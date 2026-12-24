-- Admins may delete shops, cities and districts and use "Läden finden".
ALTER TABLE "User" ADD COLUMN "isAdmin" BOOLEAN NOT NULL DEFAULT false;

-- Existing installs: the first account (the operator's) becomes the only admin.
-- Accounts that joined through an invite never qualify.
UPDATE "User" SET "isAdmin" = true
WHERE "id" = (
  SELECT "id" FROM "User"
  WHERE "id" NOT IN (SELECT "usedById" FROM "Invite" WHERE "usedById" IS NOT NULL)
  ORDER BY "createdAt" ASC, "rowid" ASC
  LIMIT 1
);
