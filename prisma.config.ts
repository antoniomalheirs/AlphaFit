import { defineConfig } from "prisma/config";
import * as dotenv from "dotenv";

// Carrega o arquivo .env correto baseado no NODE_ENV
const nodeEnv = process.env.NODE_ENV;
const envFile = nodeEnv === "test" ? ".env.test" : ".env";

dotenv.config({ path: envFile });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },

  datasource: {
    // IMPORTANTE: Usar DIRECT_URL para migrations
    // Accelerate URL (prisma+postgres://...) não suporta prisma migrate
    url: (() => {
      const directUrl = process.env.DIRECT_URL;
      const dbUrl = process.env.DATABASE_URL;

      // Para migrations, usar DIRECT_URL (conexão direta ao Supabase)
      const url = directUrl || dbUrl;

      if (!url) {
        console.error("[Prisma Config] DIRECT_URL ou DATABASE_URL não configurada!");
        throw new Error("Database URL is required");
      }

      const isAccelerateUrl = url.startsWith('prisma+postgres://') || url.startsWith('prisma://');
      if (isAccelerateUrl && !directUrl) {
        console.warn("[Prisma Config] ⚠️ DIRECT_URL não encontrada, migrations podem falhar com URL Accelerate");
      }

      console.log(`[Prisma Config] ${(nodeEnv || 'development').toUpperCase()} mode - usando ${directUrl ? 'DIRECT_URL' : 'DATABASE_URL'}`);
      return directUrl || dbUrl!;
    })(),
    ...(process.env.SHADOW_DATABASE_URL
      ? { shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL }
      : {}),
  },
});
