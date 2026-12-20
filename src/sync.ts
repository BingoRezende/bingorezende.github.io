import { useEffect, useRef, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;

// Accept legacy anon JWT or the new publishable key; never a secret key.
const anonKey = [
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
].find((k): k is string => typeof k === "string" && k.length > 0 && !k.startsWith("sb_secret"));

/** True when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are both set. */
export const syncConfigured = Boolean(url && anonKey);

if (!syncConfigured && typeof console !== "undefined") {
  // eslint-disable-next-line no-console
  console.warn(
    "[sync] Supabase keys missing at build time (VITE_SUPABASE_URL + " +
      "VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_ANON_KEY). " +
      "Sync is disabled. On GitHub Pages these come from repo Actions secrets — " +
      "check Settings -> Secrets and that the deploy workflow passes them to `pnpm build`."
  );
}

let client: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient | null {
  if (!syncConfigured) return null;
  if (!client) client = createClient(url!, anonKey!);
  return client;
}

/** Game word password -> safe slug, used as the DB row key and channel name. */
export function gameSlug(word: string): string {
  return word
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export type SyncStatus = "off" | "connecting" | "live" | "error";

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2);
}

/**
 * Master side: publishes the draw history to the `games` table on every
 * change and counts connected mobiles via the Realtime presence channel.
 */
export function useMasterSync(word: string | null, history: number[]) {
  const [status, setStatus] = useState<SyncStatus>("off");
  const [peers, setPeers] = useState(0);
  const meRef = useRef(newId());
  const statusRef = useRef<SyncStatus>("off");

  const setStatusBoth = (s: SyncStatus) => {
    statusRef.current = s;
    setStatus(s);
  };

  useEffect(() => {
    if (!word || !syncConfigured) {
      setStatusBoth("off");
      setPeers(0);
      return;
    }
    const db = getSupabase();
    if (!db) return;
    const slug = gameSlug(word);
    const ch = db.channel(`bingo-game-${slug}`, {
      config: { presence: { key: meRef.current } },
    });

    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState();
      let count = 0;
      for (const key of Object.keys(state)) {
        const entries = state[key] as Array<{ id?: string }>;
        if (entries.some((e) => e.id !== meRef.current)) count++;
      }
      setPeers(count);
    });

    ch.subscribe((s: string) => {
      if (s === "SUBSCRIBED") {
        setStatusBoth("live");
        ch.track({ id: meRef.current, role: "master", at: Date.now() });
      } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") {
        setStatusBoth("error");
        setPeers(0);
      }
    });

    return () => {
      db.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word]);

  // Publish every history change (draw, undo, reset).
  useEffect(() => {
    if (!word || !syncConfigured) return;
    const db = getSupabase();
    if (!db) return;
    let cancelled = false;
    void (async () => {
      const { error } = await db
        .from("games")
        .upsert(
          { word: gameSlug(word), history, updated_at: new Date().toISOString() },
          { onConflict: "word" }
        );
      if (!cancelled && error && statusRef.current === "live") setStatusBoth("error");
    })();
    return () => {
      cancelled = true;
    };
  }, [word, history]);

  return { status, peers };
}

/**
 * Mobile follower side: loads the current history once, then live-updates
 * on row changes. Presence-tracks itself so the master can count mobiles.
 */
export function useFollowerSync(word: string) {
  const [status, setStatus] = useState<SyncStatus>("connecting");
  const [history, setHistory] = useState<number[]>([]);
  const meRef = useRef(newId());

  useEffect(() => {
    if (!syncConfigured) {
      setStatus("off");
      return;
    }
    const db = getSupabase();
    if (!db) return;
    const slug = gameSlug(word);
    let alive = true;

    // Initial snapshot (covers the case where the game already ran).
    void db
      .from("games")
      .select("history")
      .eq("word", slug)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setStatus("error");
        else if (data && Array.isArray(data.history)) setHistory(data.history);
      });

    const ch = db.channel(`bingo-game-${slug}`, {
      config: { presence: { key: meRef.current } },
    });

    const onRow = (msg: { new?: { history?: unknown } }) => {
      const h = msg?.new?.history;
      if (Array.isArray(h)) setHistory(h);
    };
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "games", filter: `word=eq.${slug}` }, onRow);
    ch.on("postgres_changes", { event: "UPDATE", schema: "public", table: "games", filter: `word=eq.${slug}` }, onRow);

    ch.subscribe((s: string) => {
      if (!alive) return;
      if (s === "SUBSCRIBED") {
        setStatus("live");
        ch.track({ id: meRef.current, role: "mobile", at: Date.now() });
      } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") {
        setStatus("error");
      }
    });

    return () => {
      alive = false;
      db.removeChannel(ch);
    };
  }, [word]);

  return { status, history };
}