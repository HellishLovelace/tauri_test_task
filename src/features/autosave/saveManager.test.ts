import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppError, Note, UpdateNoteParams } from "../../api/tauri";
import { SaveManager } from "./saveManager";

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  let reject: (reason: unknown) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function toNote(params: UpdateNoteParams, updatedAt = 1): Note {
  return { id: params.noteId, title: params.title, body: params.body, updatedAt };
}

/** Save mock whose requests are resolved manually, in order. */
function controlledSave() {
  const calls: { params: UpdateNoteParams; request: Deferred<Note> }[] = [];
  const save = vi.fn((params: UpdateNoteParams) => {
    const request = deferred<Note>();
    calls.push({ params, request });
    return request.promise;
  });
  return { save, calls };
}

/** Save mock that resolves immediately. */
function instantSave() {
  return vi.fn((params: UpdateNoteParams) => Promise.resolve(toNote(params)));
}

describe("SaveManager", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("debounces consecutive edits into a single save with the latest draft", async () => {
    const save = instantSave();
    const onSaved = vi.fn();
    const manager = new SaveManager({ save, onSaved, debounceMs: 500 });

    manager.schedule("a", { title: "H", body: "" });
    await vi.advanceTimersByTimeAsync(300);
    manager.schedule("a", { title: "He", body: "" });
    await vi.advanceTimersByTimeAsync(300);
    manager.schedule("a", { title: "Hello", body: "world" });

    expect(save).not.toHaveBeenCalled();
    expect(manager.hasPending("a")).toBe(true);

    await vi.advanceTimersByTimeAsync(500);

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ noteId: "a", title: "Hello", body: "world" });
    expect(onSaved).toHaveBeenCalledWith({ id: "a", title: "Hello", body: "world", updatedAt: 1 });
    expect(manager.hasPending("a")).toBe(false);
  });

  it("sends an edit made during a request after it completes, with the latest version", async () => {
    const { save, calls } = controlledSave();
    const manager = new SaveManager({ save, debounceMs: 500 });

    manager.schedule("a", { title: "v1", body: "" });
    await vi.advanceTimersByTimeAsync(500);
    expect(save).toHaveBeenCalledTimes(1);

    manager.schedule("a", { title: "v2", body: "" });
    manager.schedule("a", { title: "v3", body: "" });
    await vi.advanceTimersByTimeAsync(500);
    // Still only one request in flight for the note.
    expect(save).toHaveBeenCalledTimes(1);
    expect(manager.getDraft("a")).toEqual({ title: "v3", body: "" });

    calls[0]?.request.resolve(toNote(calls[0].params));
    await vi.advanceTimersByTimeAsync(0);

    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith({ noteId: "a", title: "v3", body: "" });

    calls[1]?.request.resolve(toNote(calls[1].params));
    await vi.advanceTimersByTimeAsync(0);
    expect(manager.hasPending("a")).toBe(false);
  });

  it("keeps edits bound to their note when switching quickly between notes", async () => {
    const save = instantSave();
    const manager = new SaveManager({ save, debounceMs: 500 });

    manager.schedule("a", { title: "A1", body: "a" });
    await vi.advanceTimersByTimeAsync(100);
    const flushA = manager.flush("a"); // editor of A unmounts
    manager.schedule("b", { title: "B1", body: "b" });
    await vi.advanceTimersByTimeAsync(100);
    const flushB = manager.flush("b"); // editor of B unmounts
    manager.schedule("a", { title: "A2", body: "a" });
    await Promise.all([flushA, flushB]);
    await vi.advanceTimersByTimeAsync(500);

    expect(save.mock.calls.map(([params]) => params)).toEqual([
      { noteId: "a", title: "A1", body: "a" },
      { noteId: "b", title: "B1", body: "b" },
      { noteId: "a", title: "A2", body: "a" },
    ]);
  });

  it("flushAll sends every pending draft and waits for all requests", async () => {
    const { save, calls } = controlledSave();
    const manager = new SaveManager({ save, debounceMs: 500 });

    manager.schedule("a", { title: "A", body: "" });
    manager.schedule("b", { title: "B", body: "" });

    let done = false;
    const flushing = manager.flushAll().then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(0);

    expect(save).toHaveBeenCalledTimes(2);
    expect(done).toBe(false);

    calls[0]?.request.resolve(toNote(calls[0].params));
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(false);

    calls[1]?.request.resolve(toNote(calls[1].params));
    await flushing;
    expect(done).toBe(true);
    expect(manager.hasPending("a")).toBe(false);
    expect(manager.hasPending("b")).toBe(false);
  });

  it("flushAll waits for a request in flight and then sends the newer draft", async () => {
    const { save, calls } = controlledSave();
    const manager = new SaveManager({ save, debounceMs: 500 });

    manager.schedule("a", { title: "old", body: "" });
    await vi.advanceTimersByTimeAsync(500);
    manager.schedule("a", { title: "new", body: "" });

    const flushing = manager.flushAll();
    calls[0]?.request.resolve(toNote(calls[0].params));
    await vi.advanceTimersByTimeAsync(0);
    calls[1]?.request.resolve(toNote(calls[1].params));
    await flushing;

    expect(save).toHaveBeenLastCalledWith({ noteId: "a", title: "new", body: "" });
    expect(manager.hasPending("a")).toBe(false);
  });

  it("keeps the draft pending after a failed save and retries on flush", async () => {
    const error: AppError = { kind: "io", message: "disk full" };
    const save = vi
      .fn<(params: UpdateNoteParams) => Promise<Note>>()
      .mockRejectedValueOnce(error)
      .mockImplementation((params) => Promise.resolve(toNote(params)));
    const onError = vi.fn();
    const onSaved = vi.fn();
    const manager = new SaveManager({ save, onError, onSaved, debounceMs: 500 });

    manager.schedule("a", { title: "keep me", body: "" });
    await vi.advanceTimersByTimeAsync(500);

    expect(onError).toHaveBeenCalledWith("a", error);
    expect(manager.hasPending("a")).toBe(true);
    expect(manager.getDraft("a")).toEqual({ title: "keep me", body: "" });
    // No automatic retry loop.
    await vi.advanceTimersByTimeAsync(5000);
    expect(save).toHaveBeenCalledTimes(1);

    await manager.flush("a");
    expect(save).toHaveBeenCalledTimes(2);
    expect(onSaved).toHaveBeenCalledWith({ id: "a", title: "keep me", body: "", updatedAt: 1 });
    expect(manager.hasPending("a")).toBe(false);
  });

  it("does not overwrite a newer edit with the failed draft", async () => {
    const { save, calls } = controlledSave();
    const manager = new SaveManager({ save, onError: vi.fn(), debounceMs: 500 });

    manager.schedule("a", { title: "first", body: "" });
    await vi.advanceTimersByTimeAsync(500);
    manager.schedule("a", { title: "second", body: "" });

    calls[0]?.request.reject({ kind: "io", message: "fail" });
    await vi.advanceTimersByTimeAsync(0);

    expect(manager.getDraft("a")).toEqual({ title: "second", body: "" });
  });

  it("cancel drops the pending draft and suppresses errors of the request in flight", async () => {
    const { save, calls } = controlledSave();
    const onError = vi.fn();
    const onSaved = vi.fn();
    const manager = new SaveManager({ save, onError, onSaved, debounceMs: 500 });

    manager.schedule("a", { title: "x", body: "" });
    await vi.advanceTimersByTimeAsync(500);
    manager.schedule("a", { title: "y", body: "" });

    const cancelling = manager.cancel("a");
    calls[0]?.request.reject({ kind: "notFound", message: "gone" });
    await cancelling;
    await vi.advanceTimersByTimeAsync(1000);

    expect(save).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(manager.hasPending("a")).toBe(false);
    expect(manager.getDraft("a")).toBeNull();
  });

  it("reports save statuses", async () => {
    const { save, calls } = controlledSave();
    const statuses: string[] = [];
    const manager = new SaveManager({
      save,
      onError: vi.fn(),
      onStatusChange: (noteId, status) => statuses.push(`${noteId}:${status}`),
      debounceMs: 500,
    });

    manager.schedule("a", { title: "1", body: "" });
    await vi.advanceTimersByTimeAsync(500);
    manager.schedule("a", { title: "2", body: "" }); // edit during the request
    calls[0]?.request.resolve(toNote(calls[0].params));
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(500);
    calls[1]?.request.reject({ kind: "io", message: "fail" });
    await vi.advanceTimersByTimeAsync(0);
    await manager.cancel("a");

    expect(statuses).toEqual([
      "a:pending",
      "a:saving",
      "a:pending",
      "a:pending",
      "a:saving",
      "a:error",
      "a:idle",
    ]);
  });

  it("reports draft changes for mirroring into state", async () => {
    const { save, calls } = controlledSave();
    const drafts: [string, string | null][] = [];
    const manager = new SaveManager({
      save,
      onError: vi.fn(),
      onDraftChange: (noteId, draft) => drafts.push([noteId, draft?.title ?? null]),
      debounceMs: 500,
    });

    manager.schedule("a", { title: "1", body: "" });
    await vi.advanceTimersByTimeAsync(500); // request in flight: draft "1" is still unconfirmed
    manager.schedule("a", { title: "2", body: "" });
    calls[0]?.request.resolve(toNote(calls[0].params));
    await vi.advanceTimersByTimeAsync(500); // "2" is sent
    calls[1]?.request.reject({ kind: "io", message: "fail" }); // failed: "2" stays
    await vi.advanceTimersByTimeAsync(0);
    const retry = manager.flush("a"); // retried
    await vi.advanceTimersByTimeAsync(0);
    calls[2]?.request.resolve(toNote(calls[2].params));
    await retry;
    manager.schedule("b", { title: "x", body: "" });
    await manager.cancel("b");

    expect(drafts).toEqual([
      ["a", "1"],
      ["a", "2"],
      ["a", null],
      ["b", "x"],
      ["b", null],
    ]);
  });
});
