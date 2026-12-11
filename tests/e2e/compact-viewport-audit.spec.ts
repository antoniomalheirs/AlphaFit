import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";

test.setTimeout(360000);

test("authenticated core routes fit compact and wide viewports", async ({ page }) => {
    const timestamp = Date.now();
    const email = process.env.COMPACT_AUDIT_EMAIL ?? `compact-audit-${timestamp}@test.com`;
    const password = process.env.COMPACT_AUDIT_PASSWORD ?? "Compact123!";
    const clientName = `Cliente Compacto ${timestamp}`;

    if (!process.env.COMPACT_AUDIT_EMAIL) {
        await createTestUserViaPage(page, email, password, "Compact Audit");
    }
    let loginError: unknown;
    try {
        await loginViaUI(page, email, password);
    } catch (error) {
        loginError = error;
    }
    if (loginError) {
        if (!page.url().includes("/app")) throw loginError;
        await expect(page.locator("main")).toBeVisible({ timeout: 30000 });
    }

    const clientResponse = await page.request.post("/api/clients", {
        headers: { Origin: new URL(page.url()).origin },
        data: {
            name: clientName,
            email: `compact-${timestamp}@client.test`,
            phone: "11999999999",
        },
    });
    expect(clientResponse.ok(), await clientResponse.text()).toBeTruthy();

    const widths = [320, 360, 390, 768, 1024, 1440];
    const routes = [
        ["dashboard", "/app", /Painel do Treinador|Portal do Aluno|Bom dia|Boa tarde|Boa noite/i],
        ["clients", "/clients", /Alunos|Clientes/i],
        ["tasks", "/client-tasks", /Tarefas dos clientes|Tarefas/i],
        ["assessments", "/client-assessments", /Avaliações dos clientes|Avaliações/i],
        ["exercises", "/exercises", /Exercícios/i],
        ["calendar", "/calendar", /Calendário de Treinos/i],
        ["feedback", "/feedback", /Central de Feedback/i],
        ["profile", "/profile", /Seu perfil/i],
    ] as const;

    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    for (const [name, path, heading] of routes) {
        await page.goto(path, { waitUntil: "domcontentloaded", timeout: 30000 });
        await expect(page.locator("main")).toBeVisible({ timeout: 30000 });
        await expect(page.getByRole("heading", { level: 1, name: heading }).first(), `${path} renders its page heading`).toBeVisible({ timeout: 30000 });
        await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => { });
        if (path === "/clients" || path === "/client-tasks") {
            await expect(page.locator("h3:visible").filter({ hasText: clientName }).first(), `${path} loads the seeded client`).toBeVisible({ timeout: 30000 });
        }
        if (path === "/client-assessments") {
            await expect(page.getByRole("button", { name: `Ver avaliações de ${clientName}` }), "assessment client selector loads its active client").toBeVisible({ timeout: 30000 });
        }

        const heights: Record<number, number> = {};
        for (const width of widths) {
            await page.setViewportSize({ width, height: 844 });
            const dimensions = await page.evaluate(() => ({
                scrollWidth: document.documentElement.scrollWidth,
                scrollHeight: document.documentElement.scrollHeight,
            }));
            heights[width] = dimensions.scrollHeight;
            expect(dimensions.scrollWidth, `${path} has horizontal overflow at ${width}px`).toBeLessThanOrEqual(width);
            if (width === 390 || ((path === "/client-tasks" || path === "/client-assessments" || path === "/exercises") && (width === 320 || width === 768))) {
                await page.screenshot({ path: `test-results/compact-audit-${name}-${width}.png`, fullPage: true });
            }
        }
        console.log(`[compact-audit] ${path} document heights by width: ${JSON.stringify(heights)}`);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/exercises", { waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: /Exercícios/i }).first().waitFor({ state: "visible" });
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });
    await page.getByRole("button", { name: "Novo Exercício" }).click();
    const mediaDetails = page.locator("details").filter({ hasText: "Detalhes opcionais" }).first();
    await expect(mediaDetails).toBeVisible();
    await expect(mediaDetails).toHaveJSProperty("open", false);
    await page.screenshot({ path: "test-results/compact-audit-exercise-form-collapsed-390.png", fullPage: true });
    const mediaSummary = mediaDetails.locator("summary");
    const summaryHeight = await mediaSummary.evaluate((element) => element.getBoundingClientRect().height);
    expect(summaryHeight, "optional section remains a comfortable touch target").toBeGreaterThanOrEqual(44);
    const collapsedFormHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    await mediaSummary.click();
    const expandedFormHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(expandedFormHeight, "opening optional fields exposes the full form").toBeGreaterThan(collapsedFormHeight);
    const videoUrlInput = page.getByLabel("URL do Vídeo");
    await videoUrlInput.fill("https://example.test/video");
    await mediaSummary.press("Enter");
    await expect(mediaDetails).toHaveJSProperty("open", false);
    await mediaSummary.press("Enter");
    await expect(videoUrlInput).toHaveValue("https://example.test/video");

    const exerciseName = `Exercício Compacto ${timestamp}`;
    await page.getByLabel("Nome *").fill(exerciseName);
    const submitExercise = page.getByRole("button", { name: "Criar Exercício" });
    await page.context().setOffline(true);
    await expect(submitExercise, "saving is disabled when the device is offline").toBeDisabled();
    await page.context().setOffline(false);
    await expect(submitExercise).toBeEnabled();
    await page.route("**/api/exercise-templates", async (route) => {
        if (route.request().method() === "POST") {
            await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Falha simulada" }) });
            return;
        }
        await route.continue();
    });
    await submitExercise.click();
    await expect(page.getByText("Erro ao salvar exercício.")).toBeVisible();
    await expect(page.getByLabel("Nome *")).toHaveValue(exerciseName);
    await page.unroute("**/api/exercise-templates");
    await expect(submitExercise).toBeEnabled();
    await submitExercise.click();
    await expect(page.getByText("Exercício criado!")).toBeVisible({ timeout: 30000 });

    await page.setViewportSize({ width: 768, height: 844 });
    await page.getByRole("button", { name: "Biblioteca" }).click();
    const exerciseCard = page.locator("article").filter({ has: page.getByRole("heading", { name: exerciseName }) }).first();
    await expect(exerciseCard).toBeVisible();
    await exerciseCard.getByRole("button", { name: "Editar" }).click();
    await expect(page.getByRole("heading", { name: "Editar Exercício" })).toBeVisible();
    await expect(mediaDetails).toHaveJSProperty("open", true);
    await expect(videoUrlInput).toHaveValue("https://example.test/video");
    await page.getByRole("button", { name: "Salvar Alterações" }).click();
    await expect(page.getByRole("heading", { name: "Editar Exercício" })).not.toBeVisible();
    await exerciseCard.getByRole("button", { name: "Excluir" }).click();
    const confirmDelete = exerciseCard.getByRole("button", { name: "Confirmar?" });
    await expect(confirmDelete).toBeVisible();
    await confirmDelete.click();
    await expect(page.getByText("Exercício excluído.")).toBeVisible({ timeout: 30000 });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/client-assessments", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1, name: /Avaliações dos clientes/i })).toBeVisible();
    const assessmentClient = page.getByRole("button", { name: `Ver avaliações de ${clientName}` });
    await expect(assessmentClient).toBeVisible();
    await assessmentClient.click();
    await page.getByRole("button", { name: "Nova", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Dados da avaliação" })).toBeVisible();
    await page.getByPlaceholder("75,5").fill("80");
    await page.getByPlaceholder("175").fill("180");
    await page.getByPlaceholder("15,5").fill("20");
    await page.getByRole("button", { name: "Registrar Avaliação" }).click();
    await expect(page.getByText(/Avaliação registrada com sucesso/i)).toBeVisible({ timeout: 30000 });
    await expect(page.getByText(/80[,.]0 kg/).first()).toBeVisible();

    expect(pageErrors, "no uncaught browser errors across audited routes").toEqual([]);
});
