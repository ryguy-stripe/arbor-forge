import { describe, expect, it } from "vitest";
import { ADDRESS_FIELDS, formatAddress, validateAddress, type AddressParts } from "@/lib/address";

const FULL: AddressParts = { line1: "123 Elm St", line2: "Apt 4", city: "Portland", state: "or", zip: "97201" };

describe("booking address", () => {
  it("formats a full address", () => {
    expect(validateAddress(FULL)).toEqual({ ok: true, formatted: "123 Elm St, Apt 4, Portland, OR 97201" });
  });

  it("unit is optional", () => {
    const formatted = formatAddress({ ...FULL, line2: "  " });
    expect(formatted).toBe("123 Elm St, Portland, OR 97201");
    expect(formatted).not.toContain(", ,");
  });

  it("street, city, state and zip are required", () => {
    for (const field of ["line1", "city", "state", "zip"] as const) {
      const result = validateAddress({ ...FULL, [field]: " " });
      expect(result.ok, field).toBe(false);
      if (!result.ok) expect(result.field).toBe(field);
    }
  });

  it("zip must be 5 digits or ZIP+4", () => {
    expect(validateAddress({ ...FULL, zip: "9720" }).ok).toBe(false);
    expect(validateAddress({ ...FULL, zip: "97201-12" }).ok).toBe(false);
    expect(validateAddress({ ...FULL, zip: "97201-1234" }).ok).toBe(true);
  });

  it("state must be a US code", () => {
    expect(validateAddress({ ...FULL, state: "XX" }).ok).toBe(false);
    expect(validateAddress({ ...FULL, state: "dc" }).ok).toBe(true);
  });

  it("autofill tokens", () => {
    expect(ADDRESS_FIELDS.map((f) => f.autoComplete)).toEqual([
      "address-line1",
      "address-line2",
      "address-level2",
      "address-level1",
      "postal-code",
    ]);
  });
});
