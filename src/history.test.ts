import { describe, expect, it } from "vitest";
import { appendNumber, removeNumber } from "./history";

describe("appendNumber", () => {
  it("appends a valid number to the end", () => {
    expect(appendNumber([5, 9], 16)).toEqual([5, 9, 16]);
  });

  it("ignores duplicates", () => {
    expect(appendNumber([5, 9], 9)).toEqual([5, 9]);
  });

  it("ignores out-of-range numbers", () => {
    expect(appendNumber([5], 0)).toEqual([5]);
    expect(appendNumber([5], 76)).toEqual([5]);
    expect(appendNumber([5], -1)).toEqual([5]);
    expect(appendNumber([5], 1.5)).toEqual([5]);
  });

  it("handles the first append", () => {
    expect(appendNumber([], 42)).toEqual([42]);
  });
});

describe("removeNumber", () => {
  it("removes a called number wherever it sits", () => {
    expect(removeNumber([5, 9, 16], 9)).toEqual([5, 16]);
    expect(removeNumber([5, 9, 16], 5)).toEqual([9, 16]);
    expect(removeNumber([5, 9, 16], 16)).toEqual([5, 9]);
  });

  it("is a no-op for unknown numbers", () => {
    expect(removeNumber([5, 9], 42)).toEqual([5, 9]);
    expect(removeNumber([], 5)).toEqual([]);
  });
});