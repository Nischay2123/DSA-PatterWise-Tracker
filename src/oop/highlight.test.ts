import { describe, expect, it } from "vitest";
import { highlightLines, parseLines } from "./highlight";

describe("highlightLines", () => {
  it("keeps one entry per source line, closing spans that cross a newline", () => {
    const lines = highlightLines("/* a\n b */\nint x = 1;\n");
    expect(lines).toHaveLength(3);
    for (const l of lines) {
      expect((l.match(/<span/g) ?? []).length).toBe((l.match(/<\/span>/g) ?? []).length);
    }
    expect(lines[1]).toContain("b */");
  });
});

describe("parseLines", () => {
  it("expands ranges and lists", () => {
    expect([...parseLines("3, 5-7")]).toEqual([3, 5, 6, 7]);
    expect(parseLines(undefined).size).toBe(0);
  });
});
