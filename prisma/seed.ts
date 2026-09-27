import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const users = [
    {
      name: "Elias",
      email: process.env.ELIAS_EMAIL ?? "elias@doener.local",
      password: process.env.ELIAS_PASSWORD ?? "doener123",
      role: "normal-rater",
    },
    {
      name: "Johanna",
      email: process.env.JOHANNA_EMAIL ?? "johanna@doener.local",
      password: process.env.JOHANNA_PASSWORD ?? "veggie123",
      role: "veggie-rater",
    },
  ];

  for (const u of users) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    await prisma.user.upsert({
      where: { name: u.name },
      update: { email: u.email, passwordHash, role: u.role },
      create: { name: u.name, email: u.email, passwordHash, role: u.role },
    });
    console.log(`Seeded user: ${u.name} (${u.email})`);
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
