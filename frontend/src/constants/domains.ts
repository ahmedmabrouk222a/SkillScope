/**
 * High-craft colorblind-safe 6-domain palette tuned for both Light (#FAFAFA)
 * and Dark (#0B0F17) surfaces, plus shared numeric formatters.
 */
export const DOMAIN_PALETTE: Record<string, string> = {
  Frontend: '#2563EB',         // Cobalt Blue
  Backend: '#7C3AED',          // Deep Violet
  'AI / ML / Data': '#059669', // Emerald
  'DevOps / Cloud': '#D97706', // Warm Amber
  Databases: '#DB2777',        // Berry Rose
  Mobile: '#0891B2',           // Teal Cyan
};

export function getDomainColor(domain?: string | null): string {
  if (!domain) return '#64748B';
  return DOMAIN_PALETTE[domain] ?? '#64748B';
}

export function formatScore(value: number): string {
  return value.toFixed(3);
}

export function formatSeconds(value: number): string {
  return `${value.toFixed(2)}s`;
}
