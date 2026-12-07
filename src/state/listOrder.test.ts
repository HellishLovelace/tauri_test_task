import { describe, expect, it } from "vitest";
import type { Note } from "../api/tauri";
import { orderNotes } from "./listOrder";

const note = (id: string, updatedAt: number): Note => ({ id, title: id, body: "", updatedAt });
const ids = (notes: Note[]) => notes.map((n) => n.id);

describe("orderNotes", () => {
  it("sorts by updatedAt when the order is not frozen", () => {
    expect(ids(orderNotes([note("a", 1), note("b", 3), note("c", 2)], null))).toEqual([
      "b",
      "c",
      "a",
    ]);
  });

  it("keeps the frozen order when an edited note gets a newer updatedAt", () => {
    // "c" was opened at the bottom and is being edited: it must not jump to the top.
    const notes = [note("a", 3), note("b", 2), note("c", 99)];
    expect(ids(orderNotes(notes, ["a", "b", "c"]))).toEqual(["a", "b", "c"]);
  });

  it("puts notes missing from the frozen order on top and skips removed ones", () => {
    const notes = [note("a", 3), note("new", 10), note("c", 1)];
    expect(ids(orderNotes(notes, ["a", "b", "c"]))).toEqual(["new", "a", "c"]);
  });
});
