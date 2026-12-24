/**
 * Account admin from the command line (no account data in env vars).
 *
 *   users list
 *   users create --name Alex --email alex@example.com
 *   users set-password --email alex@example.com
 *   users set-admin --email alex@example.com [--remove]
 *
 * The password is asked for interactively (hidden). When stdin is not a
 * terminal, the first line of stdin is used instead.
 * In Docker: ./users.sh <command> …   Locally: npm run users -- <command> …
 */
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { normalizeEmail, validateNewAccount, validatePassword } from "../src/lib/accountInput";

const prisma = new PrismaClient();

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function fail(msg: string): never {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

async function readLine(prompt: string, hidden: boolean): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, _enc, cb) {
      if (!muted) process.stdout.write(chunk);
      cb();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      rl.close();
      if (hidden && process.stdin.isTTY) process.stdout.write("\n");
      resolve(answer);
    });
    muted = hidden && !!process.stdin.isTTY;
  });
}

async function askPassword(): Promise<string> {
  const pw = await readLine("Passwort: ", true);
  const ok = validatePassword(pw);
  if (!ok.ok) fail(ok.error);
  if (process.stdin.isTTY) {
    const again = await readLine("Passwort wiederholen: ", true);
    if (again !== pw) fail("Passwörter stimmen nicht überein");
  }
  return pw;
}

async function userByEmail(usage: string) {
  const raw = arg("email");
  if (!raw) fail(`Aufruf: ${usage}`);
  const user =
    (await prisma.user.findUnique({ where: { email: raw.trim() } })) ??
    (await prisma.user.findUnique({ where: { email: normalizeEmail(raw) } }));
  if (!user) fail(`Kein Nutzer mit E-Mail ${raw}`);
  return user;
}

async function main() {
  const cmd = process.argv[2];

  if (cmd === "list") {
    const users = await prisma.user.findMany({ orderBy: { createdAt: "asc" } });
    if (users.length === 0) console.log("Noch keine Nutzer. Lege einen an mit: create --name … --email …");
    for (const u of users) console.log(`${u.name}\t${u.email}\t(seit ${u.createdAt.toISOString().slice(0, 10)})${u.isAdmin ? "\tAdmin" : ""}`);
    return;
  }

  if (cmd === "create") {
    const pre = validateNewAccount({ name: arg("name"), email: arg("email"), password: "x".repeat(8) });
    if (!pre.ok) fail(`${pre.error}. Aufruf: create --name <Name> --email <E-Mail>`);
    const { name, email } = pre.value;
    if (await prisma.user.findFirst({ where: { OR: [{ name }, { email }] } })) {
      fail("Name oder E-Mail ist schon vergeben");
    }
    const passwordHash = await bcrypt.hash(await askPassword(), 10);
    // The first account runs the place; everyone after that starts without admin rights.
    const isAdmin = (await prisma.user.count()) === 0;
    await prisma.user.create({ data: { name, email, passwordHash, role: "rater", isAdmin } });
    console.log(`✓ Nutzer angelegt: ${name} (${email})${isAdmin ? ", Admin" : ""}`);
    return;
  }

  if (cmd === "set-password") {
    const user = await userByEmail("set-password --email <E-Mail>");
    const passwordHash = await bcrypt.hash(await askPassword(), 10);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    console.log(`✓ Passwort für ${user.name} gesetzt`);
    return;
  }

  if (cmd === "set-admin") {
    const user = await userByEmail("set-admin --email <E-Mail> [--remove]");
    const isAdmin = !process.argv.includes("--remove");
    await prisma.user.update({ where: { id: user.id }, data: { isAdmin } });
    console.log(`✓ ${user.name} ist ${isAdmin ? "jetzt Admin" : "kein Admin mehr"}`);
    return;
  }

  console.log("Befehle: list | create --name <Name> --email <E-Mail> | set-password --email <E-Mail> | set-admin --email <E-Mail> [--remove]");
  process.exit(cmd ? 1 : 0);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
