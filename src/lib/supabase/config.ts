export function getSupabaseConfig(): {
  url: string;
  anonKey: string;
  isConfigured: boolean;
} {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";

  const isPlaceholder =
    !url ||
    !anonKey ||
    url.includes("your-project-ref") ||
    anonKey.includes("your-publishable-or-anon-key");

  return {
    url,
    anonKey,
    isConfigured: !isPlaceholder && url.startsWith("https://"),
  };
}
