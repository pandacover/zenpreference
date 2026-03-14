const DEFAULT_SYNONYM_MAP: Record<string, string> = {
  "package manager": "packageManager",
  "package-manager": "packageManager",
  pm: "packageManager",
  theme: "theme",
  color: "theme",
  colors: "theme",
  language: "language",
  lang: "language",
  runtime: "runtime",
  framework: "framework",
};

export function extractKeyFromQuery(
  query: string,
  knownKeys: string[]
): string | null {
  const normalized = query.toLowerCase().trim();
  if (!normalized) return null;

  const toCanonical = new Map<string, string>();
  for (const key of knownKeys) {
    toCanonical.set(key.toLowerCase(), key);
  }

  for (const [synonym, canonical] of Object.entries(DEFAULT_SYNONYM_MAP)) {
    if (knownKeys.includes(canonical)) {
      toCanonical.set(synonym.toLowerCase(), canonical);
    }
  }

  const phrases = Array.from(toCanonical.keys()).sort((a, b) => b.length - a.length);
  for (const phrase of phrases) {
    if (normalized.includes(phrase)) {
      return toCanonical.get(phrase) ?? null;
    }
  }

  return null;
}
