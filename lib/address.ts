// The job address, collected as parts (so browsers can autofill each one) and
// stored as a single formatted line in appointments.address.

export type AddressParts = { line1: string; line2: string; city: string; state: string; zip: string };
export type AddressField = keyof AddressParts;

export const US_STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS",
  "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC",
  "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
] as const;

export const ADDRESS_FIELDS: { field: AddressField; label: string; autoComplete: string; optional?: true }[] = [
  { field: "line1", label: "Street address", autoComplete: "address-line1" },
  { field: "line2", label: "Apt, suite or unit", autoComplete: "address-line2", optional: true },
  { field: "city", label: "City", autoComplete: "address-level2" },
  { field: "state", label: "State", autoComplete: "address-level1" },
  { field: "zip", label: "ZIP code", autoComplete: "postal-code" },
];

const ZIP = /^\d{5}(-\d{4})?$/;

function clean(parts: AddressParts): AddressParts {
  return {
    line1: parts.line1.trim(),
    line2: parts.line2.trim(),
    city: parts.city.trim(),
    state: parts.state.trim().toUpperCase(),
    zip: parts.zip.trim(),
  };
}

/** "123 Elm St, Apt 4, Portland, OR 97201" (the unit is left out when blank). */
export function formatAddress(parts: AddressParts): string {
  const p = clean(parts);
  return [p.line1, p.line2, p.city, `${p.state} ${p.zip}`].filter(Boolean).join(", ");
}

const MESSAGES: Record<Exclude<AddressField, "line2">, string> = {
  line1: "Enter the street address where the work will be done.",
  city: "Enter the city.",
  state: "Enter a 2-letter US state, like OR.",
  zip: "Enter a 5-digit ZIP code, like 97201.",
};

export function validateAddress(
  parts: AddressParts,
): { ok: true; formatted: string } | { ok: false; field: AddressField; message: string } {
  const p = clean(parts);
  if (!p.line1) return { ok: false, field: "line1", message: MESSAGES.line1 };
  if (!p.city) return { ok: false, field: "city", message: MESSAGES.city };
  if (!(US_STATES as readonly string[]).includes(p.state)) return { ok: false, field: "state", message: MESSAGES.state };
  if (!ZIP.test(p.zip)) return { ok: false, field: "zip", message: MESSAGES.zip };
  return { ok: true, formatted: formatAddress(p) };
}
