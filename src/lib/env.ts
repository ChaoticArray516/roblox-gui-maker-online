const PLACEHOLDER_MARKERS = ["your-project", "your_project", "example.supabase.co", "xxx"];

export class SupabaseConfigurationError extends Error {
  constructor() {
    super("Supabase public configuration is missing or invalid");
    this.name = "SupabaseConfigurationError";
  }
}

export function getPublicSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;
  if (PLACEHOLDER_MARKERS.some((marker) => url.toLowerCase().includes(marker))) return null;

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  } catch {
    return null;
  }

  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getPublicSupabaseConfig() !== null;
}

export function requirePublicSupabaseConfig(): { url: string; key: string } {
  const config = getPublicSupabaseConfig();
  if (!config) throw new SupabaseConfigurationError();
  return config;
}
