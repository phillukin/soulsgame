/** Names typed by players: no control or invisible characters, single spaces, at most 24 letters. */
export function cleanName(raw: unknown, fallback: string): string {
  const s = typeof raw === "string" ? raw.replace(/\s+/g, " ").replace(/\p{C}/gu, "").trim() : "";
  return [...s].slice(0, 24).join("").trim() || fallback;
}
