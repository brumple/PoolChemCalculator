// Parse a numeric text input. Returns null for empty or non-numeric input,
// so that 0 is treated as a valid reading.
export function parseNumber(value: string): number | null {
  const trimmed = value.trim().replace(',', '.');
  if (trimmed === '') return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}
