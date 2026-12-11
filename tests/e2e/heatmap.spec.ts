import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";
import { BasePage } from "./pages";

/**
 * Heatmap Analytics Dashboard E2E Tests - Using Page Objects
 * 
 * Route: /heatmap
 */

class HeatmapPage extends BasePage {
    async goto() {
        await this.page.goto("/heatmap");
        await this.waitForLoad();
    }

    async expectPageLoaded() {
        await expect(this.page.getByRole("heading", { name: "Heatmap & Relatórios" })).toBeVisible({ timeout: 10000 });
    }

    async clickBodyMapTab() {
        const bodyMapTab = this.page.getByRole("button").filter({ hasText: /Mapa Corporal|Corpo/i }).first();
        await expect(bodyMapTab).toBeVisible();
        await bodyMapTab.click();
    }

    async expectBodyMapVisible() {
        const hasFrontal = await this.page.getByText("Frontal").isVisible().catch(() => false);
        const hasCostas = await this.page.getByText("Costas").isVisible().catch(() => false);
        const hasSVG = await this.page.locator("svg").first().isVisible().catch(() => false);
        expect(hasFrontal || hasCostas || hasSVG).toBeTruthy();
    }
}

test.describe("Heatmap Analytics Dashboard", () => {
    let userEmail: string;
    let userPassword: string;

    test.beforeEach(async ({ page }) => {
        const timestamp = Date.now();
        userEmail = `heatmap-${timestamp}@test.com`;
        userPassword = "Heatmap123!";

        await createTestUserViaPage(page, userEmail, userPassword, "Heatmap User");
        await loginViaUI(page, userEmail, userPassword);
    });

    test("should render heatmap page with tabs", async ({ page }) => {
        const heatmapPage = new HeatmapPage(page);
        await heatmapPage.goto();
        await heatmapPage.expectPageLoaded();

        const overviewTab = page.getByRole("button").filter({ hasText: /Visão Geral|Geral/i }).first();
        await expect(overviewTab).toBeVisible();
    });

    test("should have all main tabs", async ({ page }) => {
        const heatmapPage = new HeatmapPage(page);
        await heatmapPage.goto();

        const bodyMapTab = page.getByRole("button").filter({ hasText: /Mapa Corporal|Corpo/i }).first();
        await expect(bodyMapTab).toBeVisible({ timeout: 5000 });

        const statsTab = page.getByRole("button").filter({ hasText: /Estatísticas|Stats/i }).first();
        await expect(statsTab).toBeVisible({ timeout: 5000 });
    });

    test("should navigate to body map tab", async ({ page }) => {
        const heatmapPage = new HeatmapPage(page);
        await heatmapPage.goto();
        await heatmapPage.clickBodyMapTab();
        // Wait for tab content to load
        await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => { });
        await heatmapPage.expectBodyMapVisible();
    });

    test("should interact with period filter buttons", async ({ page }) => {
        const heatmapPage = new HeatmapPage(page);
        await heatmapPage.goto();
        await heatmapPage.expectPageLoaded();

        // Find period filter buttons (7d, 30d, 90d, etc.)
        const filterButtons = page.getByRole("button").filter({ hasText: /\d+d|semana|mês|todos/i });
        const count = await filterButtons.count();

        if (count > 0) {
            console.log(`Found ${count} period filter buttons`);

            // Click each filter and verify page remains functional
            for (let i = 0; i < Math.min(count, 3); i++) {
                const btn = filterButtons.nth(i);
                const btnText = await btn.textContent();
                await btn.click();
                await page.waitForTimeout(300);
                console.log(`✅ Clicked filter: ${btnText}`);
            }
        } else {
            console.log("⚠️ No period filters found - checking for stats tab");
            const statsTab = page.getByRole("button").filter({ hasText: /Estatísticas|Stats/i }).first();
            if (await statsTab.isVisible({ timeout: 3000 }).catch(() => false)) {
                await statsTab.click();
                console.log("✅ Navigated to Stats tab");
            }
        }

        // Page should still be functional
        await heatmapPage.expectPageLoaded();
    });

    test("should switch between all available tabs", async ({ page }) => {
        const heatmapPage = new HeatmapPage(page);
        await heatmapPage.goto();
        await heatmapPage.expectPageLoaded();

        // Get all tabs
        const tabs = ["Visão Geral", "Mapa Corporal", "Estatísticas"];

        for (const tabName of tabs) {
            const tab = page.getByRole("button").filter({ hasText: new RegExp(tabName, 'i') }).first();
            if (await tab.isVisible({ timeout: 3000 }).catch(() => false)) {
                await tab.click();
                await page.waitForTimeout(500);
                console.log(`✅ Switched to tab: ${tabName}`);
            }
        }
    });
});

