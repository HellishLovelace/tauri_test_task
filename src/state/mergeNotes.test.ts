import { describe, expect, it } from "vitest";
import type { Note } from "../api/tauri";
import { mergeNotes } from "./mergeNotes";

const note = (id: string, updatedAt: number, title = id): Note => ({
  id,
  title,
  body: "",
  updatedAt,
});

describe("mergeNotes", () => {
  it("adds notes that exist only in the incoming list", () => {
    expect(mergeNotes([note("a", 1)], [note("b", 2)])).toEqual([note("a", 1), note("b", 2)]);
  });

  it("does not duplicate a note present in both lists", () => {
    const created = note("menu", 5);
    // Note created from the menu while get_notes was loading; the response already contains it.
    const merged = mergeNotes([created], [note("a", 1), created]);
    expect(merged.map((n) => n.id)).toEqual(["menu", "a"]);
  });

  it("keeps a note created during loading when the response does not contain it", () => {
    const merged = mergeNotes([note("menu", 5)], [note("a", 1)]);
    expect(merged.map((n) => n.id).sort()).toEqual(["a", "menu"]);
  });

  it("prefers the newer version of a note", () => {
    expect(mergeNotes([note("a", 1, "old")], [note("a", 2, "new")])).toEqual([note("a", 2, "new")]);
    expect(mergeNotes([note("a", 3, "local")], [note("a", 2, "stale")])).toEqual([
      note("a", 3, "local"),
    ]);
  });

  it("handles empty lists", () => {
    expect(mergeNotes([], [])).toEqual([]);
    expect(mergeNotes([], [note("a", 1)])).toEqual([note("a", 1)]);
  });
});
