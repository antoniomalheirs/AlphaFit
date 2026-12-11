import { PrismaClient } from "../../../src/generated/prisma/client";
import { PrismaPg } from '@prisma/adapter-pg';

async function main() {
    const email = process.argv[2];
    if (!email) {
        console.error("Please provide an email");
        process.exit(1);
    }

    const adapter = new PrismaPg({
        connectionString: process.env.DATABASE_URL,
    });

    const prisma = new PrismaClient({ adapter });
    try {
        const user = await prisma.user.update({
            where: { email },
            data: { role: "ADMIN" },
        });
        console.log(`✅ User ${email} promoted to ADMIN (ID: ${user.id})`);
    } catch (error) {
        console.error(`❌ Error promoting user: ${error}`);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}

main();
