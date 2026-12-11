import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { encryptTotpSecret, isEncryptedTotpSecret } from "../src/lib/totpSecret";

const directUrl = process.env.DIRECT_URL;
if (!directUrl) {
  throw new Error("DIRECT_URL must point to the target database before running this migration.");
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: directUrl }) });

async function main() {
  let cursor: string | undefined;
  let migrated = 0;
  let skipped = 0;

  while (true) {
    const users = await prisma.user.findMany({
      where: { twoFactorSecret: { not: null } },
      select: { id: true, twoFactorSecret: true },
      orderBy: { id: "asc" },
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: 100,
    });
    if (users.length === 0) break;

    for (const user of users) {
      const secret = user.twoFactorSecret;
      if (!secret || isEncryptedTotpSecret(secret)) {
        skipped++;
        continue;
      }
      const result = await prisma.user.updateMany({
        where: { id: user.id, twoFactorSecret: secret },
        data: { twoFactorSecret: encryptTotpSecret(secret) },
      });
      migrated += result.count;
      if (result.count === 0) skipped++;
    }

    cursor = users[users.length - 1].id;
    if (users.length < 100) break;
  }

  let verificationCursor: string | undefined;
  let remainingPlaintext = 0;
  while (true) {
    const users = await prisma.user.findMany({
      where: { twoFactorSecret: { not: null } },
      select: { id: true, twoFactorSecret: true },
      orderBy: { id: "asc" },
      ...(verificationCursor ? { cursor: { id: verificationCursor }, skip: 1 } : {}),
      take: 100,
    });
    if (users.length === 0) break;
    remainingPlaintext += users.filter(user => user.twoFactorSecret && !isEncryptedTotpSecret(user.twoFactorSecret)).length;
    verificationCursor = users[users.length - 1].id;
    if (users.length < 100) break;
  }

  if (remainingPlaintext > 0) {
    throw new Error(`TOTP migration incomplete: ${remainingPlaintext} plaintext secrets remain.`);
  }

  console.info(`TOTP secret migration complete. Encrypted: ${migrated}; skipped/changed concurrently: ${skipped}; plaintext remaining: 0.`);
}

main()
  .catch((error: unknown) => {
    console.error("TOTP secret migration failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
