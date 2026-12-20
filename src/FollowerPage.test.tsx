import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import FollowerPage from "./FollowerPage";
import { useFollowerSync, type SyncStatus } from "./sync";

vi.mock("./sync", () => ({
  useFollowerSync: vi.fn(),
}));

const mockSync = vi.mocked(useFollowerSync);

function renderWithHistory(history: number[], status: SyncStatus = "live") {
  mockSync.mockReturnValue({ status, history });
  const utils = render(<FollowerPage word="e2e" />);
  return utils;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("FollowerPage viewer lag", () => {
  it("shows the waiting state with empty history", () => {
    const { container } = renderWithHistory([]);
    expect(container.querySelector(".follow-wait")?.textContent).toBe("Waiting for caller…");
    expect(container.querySelector(".follow-number")).toBeNull();
  });

  it("shows the first drawn number immediately", () => {
    const { container } = renderWithHistory([46]);
    expect(container.querySelector(".follow-number")?.textContent).toBe("46");
    expect(container.querySelector(".follow-letter")?.textContent).toBe("G");
  });

  it("stays one draw behind the master from the second draw on", () => {
    const { container } = renderWithHistory([46, 6]);
    expect(container.querySelector(".follow-number")?.textContent).toBe("46");
  });

  it("shows history[length-2] for longer histories", () => {
    const { container } = renderWithHistory([1, 20, 33, 50, 70]);
    expect(container.querySelector(".follow-number")?.textContent).toBe("50");
    expect(container.querySelector(".follow-letter")?.textContent).toBe("G");
  });

  it("colors the hero number by its BINGO letter", () => {
    const { container } = renderWithHistory([5, 5]);
    // length 2 -> viewer shows index 0 -> 5 -> B
    expect(container.querySelector(".follow-number")?.className).toContain("follow-number-B");
  });

  it("shows only past numbers in the strip, without the master's current one", () => {
    const { container } = renderWithHistory([5, 9, 16]);
    const pills = [...container.querySelectorAll(".history-pill")].map(
      (p) => p.textContent
    );
    expect(pills).toEqual(["5", "9"]);
  });

  it("reflects connection status", () => {
    const { container } = renderWithHistory([1, 2], "error");
    expect(container.querySelector(".follow-status")?.textContent).toContain("Disconnected");
  });
});