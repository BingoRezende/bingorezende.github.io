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
      <div className={`follow-status follow-status-${status}`} role="status">
        <span className="sync-dot" />
        <span>{STATUS_LABEL[status] ?? status}</span>
        <span className="follow-word">{word.trim().toLowerCase()}</span>
      </div>
    </div>
  );
}