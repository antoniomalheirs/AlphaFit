
import { Logtail } from "@logtail/node";
import * as dotenv from 'dotenv';
dotenv.config();

async function test() {
    if (!process.argv.includes("--send")) {
        console.log("Nenhum evento enviado. Use --send para enviar um evento de diagnóstico.");
        return;
    }

    console.log("🔍 Iniciando diagnóstico do Logtail (Região EU)...");

    const token = process.env.LOGTAIL_TOKEN;
    // Endpoint obtido do screenshot do usuário
    const endpoint = "https://s1656127.eu-nbg-2.betterstackdata.com";

    if (!token) {
        console.error("❌ ERRO: LOGTAIL_TOKEN não encontrado.");
        process.exitCode = 1;
        return;
    }

    console.log(`🌍 Endpoint Customizado: ${endpoint}`);

    // Configurando com o endpoint da Alemanha
    const logtail = new Logtail(token, {
        endpoint: endpoint
    });

    try {
        await logtail.info("Teste Region EU - Alphit", {
            user: "Diagnóstico Script",
            region: "Germany",
            timestamp: new Date().toISOString()
        });

        console.log("⏳ Aguardando flush...");
        await logtail.flush();
        console.log("✅ SUCESSO! Log enviado para a região EU (Alemanha).");
    } catch (err: unknown) {
        console.error("❌ ERRO:");
        console.error(err instanceof Error ? err : String(err));
    }
}

test();
