import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { THEMES, getTheme, loadThemeId } from "./themes";
import { jokesFor, loadJokes, saveJokes, type Jokes } from "./jokes";
import JokesPage from "./JokesPage";
import FollowerPage from "./FollowerPage";
import { letterFor } from "./letter";
import { appendNumber, removeNumber } from "./history";
import { gameSlug, syncConfigured, useMasterSync } from "./sync";

const LETTERS = ["B", "I", "N", "G", "O"] as const;
const RANGES: Record<(typeof LETTERS)[number], [number, number]> = {
  B: [1, 15],
  I: [16, 30],
  N: [31, 45],
  G: [46, 60],
  O: [61, 75],
};

function allNumbers(): number[] {
  const out: number[] = [];
  for (let n = 1; n <= 75; n++) out.push(n);
  return out;
}

function loadHistory(): number[] {
  try {
    const raw = localStorage.getItem("bingo-history");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((n): n is number => typeof n === "number" && n >= 1 && n <= 75)
      .filter((n, i, arr) => arr.indexOf(n) === i);
  } catch {
    return [];
  }
}

const JokesIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7a8.5 8.5 0 1 1 16.1-3.8Z" />
  </svg>
);

const ThemeIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="13.5" cy="6.5" r="2.5" />
    <circle cx="6.5" cy="11.5" r="2.5" />
    <circle cx="17.5" cy="13.5" r="2.5" />
    <circle cx="9.5" cy="18.5" r="2.5" />
  </svg>
);

const UndoIcon = () => (
  <svg
    className="btn-icon"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);

const CallIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3v3" />
    <path d="M12 18v3" />
    <path d="M3 12h3" />
    <path d="M18 12h3" />
    <circle cx="12" cy="12" r="5" />
  </svg>
);

const DotsIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <circle cx="12" cy="5" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="12" cy="19" r="1.8" />
  </svg>
);

const SyncIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M2 16.1A5 5 0 0 1 5.9 20" />
    <path d="M2 12.05A9 9 0 0 1 9.95 20" />
    <path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6" />
    <line x1="2" y1="20" x2="2.01" y2="20" />
  </svg>
);

const ResetIcon = () => (
  <svg
    className="btn-icon"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
    <path d="M21 3v6h-6" />
  </svg>
);

const joinWord =
  typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get("join")
    : null;

export default function App() {
  // Follower mode: any device opening ?join=<word> sees only the current number.
  if (joinWord) {
    return <FollowerPage word={joinWord} />;
  }

  const [history, setHistory] = useState<number[]>(loadHistory);
  const [gameWord, setGameWord] = useState<string | null>(() =>
    localStorage.getItem("bingo-game")
  );
  const [syncOpen, setSyncOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [wordInput, setWordInput] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { status: syncStatus, peers } = useMasterSync(gameWord, history);
  const [themeId, setThemeId] = useState<string>(loadThemeId);
  const [themesOpen, setThemesOpen] = useState(false);
  const [jokesOpen, setJokesOpen] = useState(false);
  const [jokes, setJokes] = useState<Jokes>(loadJokes);
  const [flash, setFlash] = useState(false);
  const [toast, setToast] = useState<{ n: number; letter: string; key: number } | null>(null);
  const timerRef = useRef<number | null>(null);
  const historyStripRef = useRef<HTMLDivElement>(null);
  const holdTimerRef = useRef<number | null>(null);
  const [holding, setHolding] = useState(false);
  // Live-call mode: the real caller draws; the master only annotates.
  const [liveMode, setLiveMode] = useState(
    () => localStorage.getItem("bingo-mode") === "live"
  );

  useEffect(() => {
    localStorage.setItem("bingo-mode", liveMode ? "live" : "random");
  }, [liveMode]);

  useEffect(() => {
    localStorage.setItem("bingo-history", JSON.stringify(history));
  }, [history]);

  // Keep the newest drawn number visible in the horizontal strip.
  useEffect(() => {
    const el = historyStripRef.current;
    if (el) el.scrollTo({ left: el.scrollWidth, behavior: "smooth" });
  }, [history]);

  useEffect(() => {
    saveJokes(jokes);
  }, [jokes]);

  useEffect(() => {
    const t = getTheme(themeId);
    const r = document.documentElement.style;
    r.setProperty("--bg", t.bg);
    r.setProperty("--surface", t.surface);
    r.setProperty("--surface-2", t.surface2);
    r.setProperty("--text", t.text);
    r.setProperty("--text-dim", t.dim);
    r.setProperty("--accent", t.accent);
    r.setProperty("--accent-2", t.accent2);
    ("--b --i --n --g --o").split(" ").forEach((v, i) =>
      r.setProperty(v, t.letters[i])
    );
    r.setProperty("--cell-fg", `color-mix(in srgb, ${t.text} 32%, transparent)`);
    r.setProperty("--border", `color-mix(in srgb, ${t.text} 10%, transparent)`);
    r.setProperty(
      "--shadow",
      t.dark ? "0 10px 40px rgba(0, 0, 0, 0.35)" : "0 10px 40px rgba(30, 34, 80, 0.1)"
    );
    r.setProperty(
      "--hero-text-shadow",
      t.dark ? "0 4px 30px rgba(0, 0, 0, 0.5)" : "0 4px 24px rgba(30, 34, 80, 0.18)"
    );
    document.documentElement.style.colorScheme = t.dark ? "dark" : "light";
    document.documentElement.dataset.theme = t.id;
    localStorage.setItem("bingo-theme", t.id);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", t.bg);
  }, [themeId]);

  const drawn = useMemo(() => new Set(history), [history]);
  const last = history.length > 0 ? history[history.length - 1] : null;
  const remaining = 75 - drawn.size;

  const flashOnce = useCallback(() => {
    setFlash(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setFlash(false), 450);
    if (navigator.vibrate) navigator.vibrate([50, 40, 50]);
  }, []);

  const draw = useCallback(() => {
    setHistory((prev) => {
      const pool = allNumbers().filter((n) => !prev.includes(n));
      if (pool.length === 0) return prev;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      return [...prev, pick];
    });
    flashOnce();
  }, [flashOnce]);

  // Live-call mode: record the number the real caller announced.
  const recordNumber = useCallback(
    (n: number) => {
      setHistory((prev) => appendNumber(prev, n));
      flashOnce();
    },
    [flashOnce]
  );

  // Correction: tapping a called number takes it back off the history.
  const retractNumber = useCallback((n: number) => {
    setHistory((prev) => removeNumber(prev, n));
  }, []);

  const undo = () => setHistory((prev) => prev.slice(0, -1));

  // Hold-to-draw: press and keep finger/mouse on the card for HOLD_MS.
  const HOLD_MS = 600;
  const startHold = () => {
    setHolding(true);
    if (navigator.vibrate) navigator.vibrate(15);
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      setHolding(false);
      draw();
    }, HOLD_MS);
  };
  const cancelHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHolding(false);
  };

  const [confirmReset, setConfirmReset] = useState(false);
  useEffect(() => {
    if (!confirmReset) return;
    const t = window.setTimeout(() => setConfirmReset(false), 3000);
    return () => window.clearTimeout(t);
  }, [confirmReset]);

  const reset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setHistory([]);
    setConfirmReset(false);
  };

  // Keyboard: space / enter to draw (random mode), backspace to undo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (!liveMode) draw();
      } else if (e.key === "Backspace") {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [draw, liveMode]);

  const lastLetter = last !== null ? letterFor(last) : null;

  const joinUrl = gameWord
    ? `${window.location.origin}${window.location.pathname}?join=${encodeURIComponent(gameSlug(gameWord))}`
    : null;

  useEffect(() => {
    if (!syncOpen || !joinUrl) {
      setQrDataUrl(null);
      return;
    }
    let alive = true;
    QRCode.toDataURL(joinUrl, { width: 320, margin: 1 }).then((d) => {
      if (alive) setQrDataUrl(d);
    });
    return () => {
      alive = false;
    };
  }, [syncOpen, joinUrl]);

  // Joke toast: pops at the top whenever the drawn number has frases.
  const lastJokes = last !== null ? jokesFor(jokes, last) : [];
  useEffect(() => {
    if (last === null || lastJokes.length === 0) return;
    setToast({ n: last, letter: lastLetter ?? "", key: Date.now() });
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last]);

  return (
    <div className="app">
      <header className="header">
        <h1 className="title">
          <span className="title-bingo">BINGO</span> Caller
        </h1>
        <div className="header-right">
          <div className="stats">
            <span className="stat">
              <strong>{drawn.size}</strong> drawn
            </span>
            <span className="stat">
              <strong>{remaining}</strong> left
            </span>
          </div>
          <button
            className="theme-toggle"
            onClick={() => setMenuOpen(true)}
            aria-label="Menu"
            title="Menu"
          >
            <DotsIcon />
          </button>
        </div>
      </header>

      <main className="main">
        <div className="history-strip" ref={historyStripRef} aria-label="Draw history">
          {history.map((n, i) => (
            <span
              key={`${n}-${i}`}
              className={`history-pill history-pill-${letterFor(n)} ${i === history.length - 1 ? "history-pill-latest" : ""}`}
            >
              {n}
            </span>
          ))}
        </div>

        <section
          className={`hero ${last !== null ? "hero-active" : ""} ${flash ? "hero-flash" : ""}`}
          data-letter={lastLetter ?? ""}
          aria-live="polite"
          role={liveMode ? undefined : "button"}
          tabIndex={liveMode ? undefined : 0}
          onPointerDown={liveMode ? undefined : startHold}
          onPointerUp={liveMode ? undefined : cancelHold}
          onPointerLeave={liveMode ? undefined : cancelHold}
          onPointerCancel={liveMode ? undefined : cancelHold}
          onContextMenu={liveMode ? undefined : (e) => e.preventDefault()}
          aria-label={liveMode ? "Last called number" : "Hold to draw a number"}
        >
          {last !== null ? (
            <>
              <span className="hero-letter">{lastLetter}</span>
              <span className="hero-number">{last}</span>
            </>
          ) : (
            <span className="hero-empty">
              {remaining === 0
                ? "All drawn"
                : liveMode
                  ? "Tap numbers on the board"
                  : "Hold to draw"}
            </span>
          )}
          {holding && <span className="hero-hold-bar" style={{ animationDuration: `${HOLD_MS}ms` }} />}
        </section>

        <section className="controls">
          <div className="controls-row">
            <button className="btn btn-ghost" onClick={undo} disabled={history.length === 0}>
              <UndoIcon /> Undo
            </button>
            <button className={`btn btn-ghost ${confirmReset ? "btn-danger" : ""}`} onClick={reset} disabled={history.length === 0}>
              {confirmReset ? "Tap again to confirm" : (
                <>
                  <ResetIcon /> Reset
                </>
              )}
            </button>
          </div>
        </section>

        <section className="board" aria-label="All called numbers">
          {LETTERS.map((letter) => {
            const [lo, hi] = RANGES[letter];
            const nums: number[] = [];
            for (let n = lo; n <= hi; n++) nums.push(n);
            const order = history.filter((n) => letterFor(n) === letter);
            const orderIndex = new Map(order.map((n, i) => [n, i + 1]));
            return (
              <div className="row" key={letter} data-letter={letter}>
                <div className="row-label">{letter}</div>
                <div className="cells">
                  {nums.map((n) => {
                    const called = drawn.has(n);
                    return (
                      <div
                        key={n}
                        className={`cell ${called ? "cell-called" : ""} ${liveMode ? "cell-live" : ""}`}
                        title={called ? `Called #${orderIndex.get(n)}` : liveMode ? `Call ${n}` : undefined}
                        onClick={liveMode ? () => (called ? retractNumber(n) : recordNumber(n)) : undefined}
                        role={liveMode ? "button" : undefined}
                        aria-pressed={liveMode ? called : undefined}
                      >
                        <span className="cell-num">{n}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      </main>

      <footer className="footer">
        {liveMode
          ? "Live call: tap called numbers on the board · tap a called number to retract · Backspace undoes"
          : "Hold the card to draw · Space / Enter also draws · Backspace undoes"}
      </footer>

      {toast && lastJokes.length > 0 && (
        <div className="toast" data-letter={toast.letter} key={toast.key} role="status">
          <span className="joke-number">{toast.n}</span>
          <span className="joke-text">{lastJokes.join(" · ")}</span>
        </div>
      )}

      {jokesOpen && (
        <JokesPage
          jokes={jokes}
          setJokes={setJokes}
          onClose={() => setJokesOpen(false)}
        />
      )}

      {themesOpen && (
        <div className="theme-backdrop" onClick={() => setThemesOpen(false)}>
          <div
            className="theme-sheet"
            role="dialog"
            aria-label="Choose a theme"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="theme-sheet-title">Themes</div>
            {(["Light", "Dark"] as const).map((group) => (
              <div className="theme-group" key={group}>
                <div className="theme-group-label">{group}</div>
                <div className="theme-grid">
                  {THEMES.filter((t) => t.group === group).map((t) => (
                    <button
                      key={t.id}
                      className={`theme-option ${t.id === themeId ? "theme-option-active" : ""}`}
                      onClick={() => {
                        setThemeId(t.id);
                        setThemesOpen(false);
                      }}
                    >
                      <span className="theme-dots">
                        {t.letters.map((c, i) => (
                          <span key={i} className="theme-dot" style={{ background: c }} />
                        ))}
                      </span>
                      <span className="theme-name">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {menuOpen && (
        <div className="theme-backdrop" onClick={() => setMenuOpen(false)}>
          <div
            className="theme-sheet menu-sheet"
            role="menu"
            aria-label="Menu"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="menu-status">
              <span className={`sync-dot sync-chip-${syncConfigured ? syncStatus : "off"}`} />
              <span>
                {!syncConfigured
                  ? "Sync off — no Supabase keys in this build"
                  : gameWord
                    ? syncStatus === "live"
                      ? `Live · ${peers} online`
                      : `Sync ${syncStatus}`
                    : "Sync off"}
              </span>
            </div>
            <button
              className="menu-item"
              role="menuitem"
              onClick={() => {
                setWordInput(gameWord ?? "");
                setSyncOpen(true);
                setMenuOpen(false);
              }}
            >
              <SyncIcon /> Sync settings
            </button>
            <button
              className="menu-item"
              role="menuitem"
              onClick={() => {
                setLiveMode((v) => !v);
                setMenuOpen(false);
              }}
            >
              <CallIcon /> {liveMode ? "Drawing: live call" : "Drawing: random"}
            </button>
            <button
              className="menu-item"
              role="menuitem"
              onClick={() => {
                setJokesOpen(true);
                setMenuOpen(false);
              }}
            >
              <JokesIcon /> Edit bingo jokes
            </button>
            <button
              className="menu-item"
              role="menuitem"
              onClick={() => {
                setThemesOpen(true);
                setMenuOpen(false);
              }}
            >
              <ThemeIcon /> Change theme
            </button>
          </div>
        </div>
      )}

      {syncOpen && (
        <div className="theme-backdrop" onClick={() => setSyncOpen(false)}>
          <div
            className="theme-sheet sync-sheet"
            role="dialog"
            aria-label="Sync settings"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="theme-sheet-title">Sync to mobiles</div>
            {!syncConfigured && (
              <p className="sync-warn">
                This build has no Supabase keys, so sync is disabled. Locally: put
                VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env. On
                GitHub Pages: add them as repo Actions secrets and redeploy.
              </p>
            )}
            <label className="sync-label" htmlFor="game-word">
              Game word password
            </label>
            <input
              id="game-word"
              className="sync-input"
              value={wordInput}
              onChange={(e) => setWordInput(e.target.value)}
              placeholder="e.g. friday-night"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
            <div className="sync-actions">
              <button
                className="btn btn-ghost"
                onClick={() => {
                  const w = wordInput.trim();
                  localStorage.setItem("bingo-game", w);
                  setGameWord(w || null);
                  setCopied(false);
                }}
                disabled={wordInput.trim().length === 0}
              >
                Connect
              </button>
              <button
                className="btn btn-ghost btn-danger"
                onClick={() => {
                  localStorage.removeItem("bingo-game");
                  setGameWord(null);
                  setWordInput("");
                  setQrDataUrl(null);
                }}
                disabled={!gameWord}
              >
                Disconnect
              </button>
              <button className="btn btn-ghost" onClick={() => setSyncOpen(false)}>
                Close
              </button>
            </div>
            {joinUrl && (
              <div className="sync-qr-block">
                {qrDataUrl ? (
                  <img className="sync-qr" src={qrDataUrl} alt="Join QR code" />
                ) : (
                  <div className="sync-qr-empty">Generating QR…</div>
                )}
                <p className="sync-hint">
                  Scan to join <strong>{gameSlug(gameWord ?? "")}</strong>, or open:
                </p>
                <button
                  className="sync-url"
                  onClick={() => {
                    void navigator.clipboard?.writeText(joinUrl).then(() => {
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1500);
                    });
                  }}
                  title="Copy join link"
                >
                  {copied ? "Copied!" : joinUrl}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
