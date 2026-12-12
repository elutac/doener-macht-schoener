/** Validation for account data (invite signup, password change, CLI). No DB access. */

export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 200;
export const MAX_NAME = 40;

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export function normalizeEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

export function validatePassword(raw: unknown): Result<string> {
  if (typeof raw !== "string" || raw.length < MIN_PASSWORD) {
    return { ok: false, error: `Passwort muss mindestens ${MIN_PASSWORD} Zeichen haben` };
  }
  if (raw.length > MAX_PASSWORD) return { ok: false, error: "Passwort ist zu lang" };
  return { ok: true, value: raw };
}

export interface NewAccount {
  name: string;
  email: string;
  password: string;
}

export function validateNewAccount(body: unknown): Result<NewAccount> {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.trim().replace(/\s+/g, " ") : "";
  if (!name) return { ok: false, error: "Name erforderlich" };
  if (name.length > MAX_NAME) return { ok: false, error: `Name darf höchstens ${MAX_NAME} Zeichen haben` };

  const email = normalizeEmail(b.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { ok: false, error: "Ungültige E-Mail-Adresse" };
  }

  const pw = validatePassword(b.password);
  if (!pw.ok) return pw;
  return { ok: true, value: { name, email, password: pw.value } };
}
