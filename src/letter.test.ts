import { describe, it, expect } from "vitest";
import { letterFor } from "./letter";

describe("letterFor", () => {
  it("maps each BINGO range boundary correctly", () => {
    expect(letterFor(1)).toBe("B");
    expect(letterFor(15)).toBe("B");
    expect(letterFor(16)).toBe("I");
    expect(letterFor(30)).toBe("I");
    expect(letterFor(31)).toBe("N");
    expect(letterFor(45)).toBe("N");
    expect(letterFor(46)).toBe("G");
    expect(letterFor(60)).toBe("G");
    expect(letterFor(61)).toBe("O");
    expect(letterFor(75)).toBe("O");
  });

  it("is monotonic across the whole 1..75 board", () => {
    const letters = Array.from({ length: 75 }, (_, i) => letterFor(i + 1));
    expect(letters.join("")).toBe("B".repeat(15) + "I".repeat(15) + "N".repeat(15) + "G".repeat(15) + "O".repeat(15));
  });
});