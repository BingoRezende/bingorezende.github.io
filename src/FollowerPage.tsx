import { useEffect, useRef } from "react";
import { useFollowerSync } from "./sync";
import { letterFor } from "./letter";

const STATUS_LABEL: Record<string, string> = {
  connecting: "Connecting…",
  live: "Live",
  error: "Disconnected — reload",
  off: "Sync not configured",
};

/**
 * Mobile follower view: shows ONLY the current number, big.
 * Reached via ?join=<word> on any device.
 */
export default function FollowerPage({ word }: { word: string }) {
  const { status, history } = useFollowerSync(word);
  // Viewer stays one draw behind the master: it shows the PREVIOUS number,
  // so the master controls the reveal to the audience. On the very first
  // draw there is nothing behind it, so the first number shows as-is.
  const last = history.length > 0 ? history[Math.max(0, history.length - 2)] : null;
  // Strip mirrors only what the viewer has seen: everything up to and
  // including the hero number, without the master's unpublished current one.
  const shown = history.slice(0, Math.max(0, history.length - 1));
  const stripRef = useRef<HTMLDivElement>(null);

  // Keep the newest drawn number visible in the horizontal strip.
  useEffect(() => {
    const el = stripRef.current;
    if (el && typeof el.scrollTo === "function")
      el.scrollTo({ left: el.scrollWidth, behavior: "smooth" });
  }, [history]);
  const letter = last !== null ? letterFor(last) : null;

  return (
    <div className="follow">
      {last !== null && letter !== null ? (
        <>
          <span className={`follow-letter follow-letter-${letter}`}>{letter}</span>
          <span className={`follow-number follow-number-${letter}`}>{last}</span>
        </>
      ) : (
        <span className="follow-wait">Waiting for caller…</span>
      )}
      {shown.length > 0 && (
        <div className="history-strip follow-history" ref={stripRef} aria-label="Draw history">
          {shown.map((n, i) => (
            <span
              key={`${n}-${i}`}
              className={`history-pill history-pill-${letterFor(n)} ${
                i === shown.length - 1 ? "history-pill-latest" : ""
              }`}
            >
              {n}
            </span>
          ))}
        </div>
      )}
      <div className={`follow-status follow-status-${status}`} role="status">
        <span className="sync-dot" />
        <span>{STATUS_LABEL[status] ?? status}</span>
        <span className="follow-word">{word.trim().toLowerCase()}</span>
      </div>
    </div>
  );
}