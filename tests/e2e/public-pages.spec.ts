import { test, expect } from "@playwright/test";

/**
 * Public Pages E2E Tests
 * 
 * Tests for public pages that don't require authentication:
 * - Landing page (/)
 * - Hits Heatmap demo (/hits-heatmap)
 */

test.setTimeout(60000);

test.describe("Landing Page", () => {

    test("should display landing page with AlphaFit branding", async ({ page }) => {
        await page.goto("/");
        await page.waitForLoadState("domcontentloaded");

        // Check for main heading
        await expect(page.getByRole("heading", { name: /AlphaFit/i })).toBeVisible({ timeout: 10000 });
    });

    test("should show value proposition text", async ({ page }) => {
        await page.goto("/");
        await page.waitForLoadState("domcontentloaded");

        // Check for description
        const description = page.getByText(/Gerencie seus alunos|plataforma|personal trainers/i);
        await expect(description.first()).toBeVisible({ timeout: 10000 });
    });

    test("should have CTA buttons for register and login", async ({ page }) => {
        await page.goto("/");
        await page.waitForLoadState("domcontentloaded");

        // Check for CTA buttons
        const registerBtn = page.getByRole("link", { name: /Começar grátis|Criar conta/i });
        await expect(registerBtn.first()).toBeVisible({ timeout: 10000 });

        const loginBtn = page.getByRole("link", { name: /Já tenho conta|Entrar/i });
        await expect(loginBtn.first()).toBeVisible({ timeout: 10000 });
    });

    test("should navigate to register from CTA", async ({ page }) => {
        await page.goto("/");
        await page.waitForLoadState("domcontentloaded");

        const registerBtn = page.getByRole("link", { name: /Começar grátis|Criar conta/i }).first();
        await registerBtn.click();

        await expect(page).toHaveURL(/\/register/, { timeout: 10000 });
    });

    test("should display feature cards", async ({ page }) => {
        await page.goto("/");
        await page.waitForLoadState("domcontentloaded");

        // Check for feature cards
        const features = [
            /Treinos Personalizados/i,
            /Avaliações Físicas/i,
            /Feedback Direto/i
        ];

        for (const feature of features) {
            const featureText = page.getByText(feature);
            await expect(featureText.first()).toBeVisible({ timeout: 5000 });
        }
    });

    test("should display stats section", async ({ page }) => {
        await page.goto("/");
        await page.waitForLoadState("domcontentloaded");

        // Check for stats
        const trainerStat = page.getByText(/\+500 treinadores/i);
        await expect(trainerStat.first()).toBeVisible({ timeout: 5000 });
    });
});

test.describe("Hits Heatmap Demo Page", () => {

    test("should display hits-heatmap page with title", async ({ page }) => {
        await page.goto("/hits-heatmap");
        await page.waitForLoadState("domcontentloaded");

        // Check for main heading
        const heading = page.getByText(/Visualize seu treino com HITS e Heatmap/i);
        await expect(heading.first()).toBeVisible({ timeout: 10000 });
    });

    test("should show demo data badge", async ({ page }) => {
        await page.goto("/hits-heatmap");
        await page.waitForLoadState("domcontentloaded");

        // Check for demo badge
        const demoBadge = page.getByText(/Dados de demonstração/i);
        await expect(demoBadge.first()).toBeVisible({ timeout: 10000 });
    });

    test("should display frontal and back heatmap views", async ({ page }) => {
        await page.goto("/hits-heatmap");
        await page.waitForLoadState("domcontentloaded");

        // Check for heatmap sections
        const frontal = page.getByText("Frontal");
        const costas = page.getByText("Costas");

        await expect(frontal.first()).toBeVisible({ timeout: 10000 });
        await expect(costas.first()).toBeVisible({ timeout: 10000 });
    });

    test("should show muscle chart with HITS data", async ({ page }) => {
        await page.goto("/hits-heatmap");
        await page.waitForLoadState("domcontentloaded");

        // Check for HITS chart section
        const hitsSection = page.getByText(/Gráfico HITS por músculo/i);
        await expect(hitsSection.first()).toBeVisible({ timeout: 10000 });
    });

    test("should display summary stats", async ({ page }) => {
        await page.goto("/hits-heatmap");
        await page.waitForLoadState("domcontentloaded");

        // Check for summary section
        const summary = page.getByText(/12 treinos analisados/i);
        await expect(summary.first()).toBeVisible({ timeout: 10000 });

        const completion = page.getByText(/85% de conclusão/i);
        await expect(completion.first()).toBeVisible({ timeout: 10000 });
    });

    test("should have CTA to create account", async ({ page }) => {
        await page.goto("/hits-heatmap");
        await page.waitForLoadState("domcontentloaded");

        // Check for CTA
        const ctaText = page.getByText(/Quer ver seu próprio Heatmap/i);
        await expect(ctaText.first()).toBeVisible({ timeout: 10000 });

        const createAccountBtn = page.getByRole("link", { name: /Criar conta grátis/i });
        await expect(createAccountBtn.first()).toBeVisible({ timeout: 5000 });
    });

    test("should have back link to landing page", async ({ page }) => {
        await page.goto("/hits-heatmap");
        await page.waitForLoadState("domcontentloaded");

        // Check for back link
        const backLink = page.getByRole("link", { name: /Voltar para o AlphaFit/i });
        await expect(backLink.first()).toBeVisible({ timeout: 10000 });
    });

    test("should display heatmap legend", async ({ page }) => {
        await page.goto("/hits-heatmap");
        await page.waitForLoadState("domcontentloaded");

        // Check for legend items
        const legendItems = [
            /Altíssima/i,
            /Alta/i,
            /Média/i,
            /Sem atividade/i
        ];

        for (const item of legendItems) {
            const legend = page.getByText(item);
            await expect(legend.first()).toBeVisible({ timeout: 5000 });
        }
    });
});
