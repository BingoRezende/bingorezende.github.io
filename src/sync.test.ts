import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function loadSync() {
  vi.resetModules();
  return import("./sync");
}

describe("gameSlug", () => {
  it("lowercases and trims", async () => {
    const { gameSlug } = await loadSync();
    expect(gameSlug("  Friday Night ")).toBe("friday-night");
  });

  it("collapses runs of separators and strips edges", async () => {
    const { gameSlug } = await loadSync();
    expect(gameSlug("Hello   World")).toBe("hello-world");
    expect(gameSlug("+++abc###")).toBe("abc");
  });

  it("replaces characters that would break realtime topics", async () => {
    const { gameSlug } = await loadSync();
    // '+' '#' '/' and spaces can never appear in a topic segment
    expect(gameSlug("a+b/c#d e")).toBe("a-b-c-d-e");
  });

  it("handles empty and symbol-only input", async () => {
    const { gameSlug } = await loadSync();
    expect(gameSlug("")).toBe("");
    expect(gameSlug("   ")).toBe("");
    expect(gameSlug("###")).toBe("");
  });

  it("keeps unicode words typeable by lowering only", async () => {
    const { gameSlug } = await loadSync();
    // non [a-z0-9-] collapses to '-', so pt-BR accents/diacritics become dashes
    expect(gameSlug("Corrida")).toBe("corrida");
  });
});

describe("sync key selection", () => {
  const URL = "https://example.supabase.co";

  it("is unconfigured when no keys are set", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", URL);
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "");
    const m = await loadSync();
    expect(m.syncConfigured).toBe(false);
    expect(m.getSupabase()).toBeNull();
  });

  it("accepts a publishable key", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", URL);
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "");
    const m = await loadSync();
    expect(m.syncConfigured).toBe(true);
    expect(m.getSupabase()).not.toBeNull();
  });

  it("accepts a legacy anon JWT key", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", URL);
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "eyJhbGciOiJIUzI1NiJ9.payload.sig");
    const m = await loadSync();
    expect(m.syncConfigured).toBe(true);
  });

  it("refuses a secret key even when it is the only key present", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", URL);
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "sb_secret_leaked");
    const m = await loadSync();
    expect(m.syncConfigured).toBe(false);
    expect(m.getSupabase()).toBeNull();
  });

  it("prefers the publishable key over a secret anon key", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", URL);
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_good");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "sb_secret_bad");
    const m = await loadSync();
    expect(m.syncConfigured).toBe(true);
  });

  it("is unconfigured without a URL even with a good key", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "");
    const m = await loadSync();
    expect(m.syncConfigured).toBe(false);
  });
});