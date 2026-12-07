import { describe, expect, it } from "vitest";
import { formatUpdatedAt, notePreview } from "./formatDate";

describe("formatUpdatedAt", () => {
  const now = new Date(2026, 11, 7, 15, 0);

  it("shows time for today and yesterday", () => {
    expect(formatUpdatedAt(new Date(2026, 11, 7, 9, 5).getTime(), now)).toBe("сегодня, 09:05");
    expect(formatUpdatedAt(new Date(2026, 11, 6, 23, 59).getTime(), now)).toBe("вчера, 23:59");
  });

  it("shows the date for older notes", () => {
    expect(formatUpdatedAt(new Date(2026, 10, 30, 12, 0).getTime(), now)).toBe("30.11.2026");
  });
});

describe("notePreview", () => {
  it("returns the first non-empty line", () => {
    expect(notePreview("\n\n  Молоко, хлеб  \nсыр")).toBe("Молоко, хлеб");
    expect(notePreview("   \n ")).toBe("");
  });
});
