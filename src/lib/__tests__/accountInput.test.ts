import { describe, expect, it } from "vitest";
import { normalizeEmail, validateNewAccount, validatePassword } from "@/lib/accountInput";

describe("validatePassword", () => {
  it("requires at least 8 characters", () => {
    expect(validatePassword("1234567").ok).toBe(false);
    expect(validatePassword("12345678")).toEqual({ ok: true, value: "12345678" });
  });
  it("rejects non-strings and absurd lengths", () => {
    expect(validatePassword(undefined).ok).toBe(false);
    expect(validatePassword(12345678).ok).toBe(false);
    expect(validatePassword("x".repeat(201)).ok).toBe(false);
  });
});

describe("validateNewAccount", () => {
  const base = { name: "Kemal", email: "kemal@example.com", password: "supergeheim" };

  it("normalizes name and email", () => {
    const r = validateNewAccount({ ...base, name: "  Kemal   K. ", email: " Kemal@Example.COM " });
    expect(r).toEqual({ ok: true, value: { name: "Kemal K.", email: "kemal@example.com", password: "supergeheim" } });
  });

  it.each([
    [{ ...base, name: "" }, "Name"],
    [{ ...base, name: "x".repeat(41) }, "Name"],
    [{ ...base, email: "nope" }, "E-Mail"],
    [{ ...base, password: "kurz" }, "Passwort"],
  ])("rejects %o", (input, msg) => {
    const r = validateNewAccount(input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain(msg);
  });

  it("handles garbage bodies", () => {
    expect(validateNewAccount(null).ok).toBe(false);
    expect(validateNewAccount("x").ok).toBe(false);
  });

  it("normalizeEmail ignores non-strings", () => {
    expect(normalizeEmail(42)).toBe("");
  });
});
