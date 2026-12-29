// Parsing and validation for numeric text inputs.

const THOUSANDS_GROUPED = /^\d{1,3}(,\d{3})+(\.\d+)?$/; // 10,000 or 1,234.5
const COMMA_DECIMAL = /^\d*,\d+$/; // 7,5 (but not 3,400: see THOUSANDS_GROUPED)
const PLAIN = /^[+-]?(\d+\.?\d*|\.\d+)$/;

export function isBlank(value: string): boolean {
  return value.trim() === '';
}

// Parse a numeric text input. Returns null for empty or non-numeric input,
// so that 0 is a valid reading. Commas are read as thousands separators when
// grouped in threes ("3,400" = 3400) and otherwise as a decimal point
// ("7,5" = 7.5).
export function parseNumber(value: string): number | null {
  const trimmed = value.trim().replace(/\s/g, '');
  if (trimmed === '') return null;

  let normalized: string;
  if (THOUSANDS_GROUPED.test(trimmed)) {
    normalized = trimmed.replace(/,/g, '');
  } else if (COMMA_DECIMAL.test(trimmed)) {
    normalized = trimmed.replace(',', '.');
  } else if (PLAIN.test(trimmed)) {
    normalized = trimmed;
  } else {
    return null;
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

// Parse an optional input: blank gives the fallback, invalid text gives null.
export function parseOptional(value: string, fallback: number = 0): number | null {
  return isBlank(value) ? fallback : parseNumber(value);
}

export type Field =
  | 'volume' | 'fc' | 'cc' | 'ph' | 'ta' | 'ch' | 'cya' | 'salt'
  | 'borate' | 'temperature' | 'bleach' | 'acid';

// Plausible ranges for pool readings and products. Values outside these are
// almost certainly typos and would produce dangerous doses.
export const LIMITS: Record<Field, { label: string; min: number; max: number; unit: string }> = {
  volume: { label: 'Pool volume', min: 50, max: 2_000_000, unit: 'gallons' },
  fc: { label: 'Free chlorine', min: 0, max: 50, unit: 'ppm' },
  cc: { label: 'Combined chlorine', min: 0, max: 20, unit: 'ppm' },
  ph: { label: 'pH', min: 6, max: 9, unit: '' },
  ta: { label: 'Total alkalinity', min: 0, max: 400, unit: 'ppm' },
  ch: { label: 'Calcium hardness', min: 0, max: 2000, unit: 'ppm' },
  cya: { label: 'CYA', min: 0, max: 300, unit: 'ppm' },
  salt: { label: 'Salt', min: 0, max: 10000, unit: 'ppm' },
  borate: { label: 'Borate', min: 0, max: 100, unit: 'ppm' },
  temperature: { label: 'Water temperature', min: 32, max: 120, unit: '°F' },
  bleach: { label: 'Bleach strength', min: 1, max: 15, unit: '%' },
  acid: { label: 'Acid strength', min: 5, max: 40, unit: '%' },
};

// Returns an error message if value is missing or outside the field's range.
export function rangeError(field: Field, value: number | null): string | null {
  const { label, min, max, unit } = LIMITS[field];
  const range = `${min.toLocaleString('en-US')}–${max.toLocaleString('en-US')}${unit ? ' ' + unit : ''}`;
  if (value === null) return `${label}: enter a number (${range}).`;
  if (value < min || value > max) return `${label} must be between ${range}.`;
  return null;
}

// Validate several fields; returns the first error message, or null.
export function firstRangeError(checks: [Field, number | null][]): string | null {
  for (const [field, value] of checks) {
    const error = rangeError(field, value);
    if (error) return error;
  }
  return null;
}
