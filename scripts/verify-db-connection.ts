import { PrismaClient } from '../src/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env' });

const connectionUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;

if (!connectionUrl) {
    console.error("❌ DIRECT_URL ou DATABASE_URL não encontrada nas variáveis de ambiente");
    process.exit(1);
}

const maskedUrl = connectionUrl.replace(/:([^:@]+)@/, ':****@').replace(/api_key=[^&]*/, 'api_key=****');
console.log(`Testing connection to: ${maskedUrl}`);

const parsedConnectionUrl = new URL(connectionUrl);
const connectionHost = parsedConnectionUrl.hostname.replace(/^\[|\]$/g, '').toLowerCase();
const isLoopback = ['localhost', '127.0.0.1', '::1'].includes(connectionHost);
const requiresTls = !isLoopback || parsedConnectionUrl.searchParams.get('sslmode') === 'require';
const pool = new pg.Pool({
    connectionString: connectionUrl,
    max: 1,
    ...(requiresTls ? { ssl: { rejectUnauthorized: true } } : {}),
});

const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
    try {
        console.log("Attempting to connect...");
        await prisma.$connect();
        console.log("✅ Successfully connected to database via DIRECT_URL!");

        // Try a simple query
        const userCount = await prisma.user.count();
        console.log(`✅ Can query database. User count: ${userCount}`);

    } catch (error) {
        console.error("❌ Failed to connect via DIRECT_URL:");
        console.error(error);
        process.exitCode = 1;
    } finally {
        await prisma.$disconnect();
        await pool.end();
    }
}

main();
