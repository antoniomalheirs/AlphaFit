// scripts/update-exercise-types.ts
// Script para atualizar exercícios existentes para tipo NORMAL

// Carregar variáveis de ambiente primeiro
import "dotenv/config";

import { prisma } from "../src/lib/prisma";

async function main() {
    const args = new Set(process.argv.slice(2));
    const apply = args.has("--apply");
    const confirmed = args.has("--confirm-reset-all-types");
    const allowProduction = args.has("--allow-production");

    if (process.env.NODE_ENV === "production" && !allowProduction) {
        throw new Error("Execução em produção exige a flag explícita --allow-production.");
    }

    const typeCounts = await prisma.clientTaskExercise.groupBy({
        by: ["exerciseType"],
        _count: { _all: true },
    });
    console.log("Tipos encontrados (preview, sem alterações):");
    console.table(typeCounts.map(({ exerciseType, _count }) => ({
        exerciseType,
        count: _count._all,
    })));

    if (!apply) {
        console.log("Nenhum dado foi alterado. Use --apply --confirm-reset-all-types para aplicar.");
        return;
    }
    if (!confirmed) {
        throw new Error("A alteração global exige --confirm-reset-all-types.");
    }

    const result = await prisma.clientTaskExercise.updateMany({
        where: { exerciseType: { not: "NORMAL" } },
        data: {
            exerciseType: "NORMAL",
        },
    });

    console.log("✅ Exercícios atualizados para NORMAL: " + result.count);
}

main()
    .catch((e) => {
        console.error("❌ Erro ao atualizar:", e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
