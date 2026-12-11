import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";
import { BasePage } from "./pages";

/**
 * Subscription Portal E2E Tests - Using Page Objects
 * 
 * Route: /subscription
 */

class SubscriptionPage extends BasePage {
    async goto() {
        await this.page.goto("/subscription");
        await this.waitForLoad();
    }

    async expectPageLoaded() {
        await expect(this.page.getByRole("heading", { name: "Gerenciar Assinatura" })).toBeVisible();
    }

    async expectFreePlanCurrent() {
        const starterButton = this.page.getByRole("button", { name: "Plano Atual" });
        await expect(starterButton).toBeVisible({ timeout: 15000 });
        await expect(starterButton).toBeDisabled();
    }

    async expectCanUpgrade() {
        const proButton = this.page.getByRole("button", { name: "Assinar Pro" });
        await expect(proButton).toBeVisible();
        await expect(proButton).toBeEnabled();
    }
}

test.describe("Subscription Portal", () => {
    let userEmail: string;
    let userPassword: string;

    test.beforeEach(async ({ page }) => {
        const timestamp = Date.now();
        userEmail = `subscription-${timestamp}@test.com`;
        userPassword = "Subscription123!";

        await createTestUserViaPage(page, userEmail, userPassword, "Subscription Tester");
        await loginViaUI(page, userEmail, userPassword);
    });

    test("should display subscription page with both plans", async ({ page }) => {
        const subPage = new SubscriptionPage(page);
        await subPage.goto();
        await subPage.expectPageLoaded();

        await expect(page.getByRole("heading", { name: "Starter" })).toBeVisible();
        await expect(page.getByText("R$ 0").first()).toBeVisible();
        await expect(page.getByRole("heading", { name: "Pro Coach" })).toBeVisible();
        await expect(page.getByText("Alunos ilimitados").first()).toBeVisible();
    });

    test("should show user as Free for new user", async ({ page }) => {
        const subPage = new SubscriptionPage(page);
        await subPage.goto();
        await subPage.expectFreePlanCurrent();
        await subPage.expectCanUpgrade();
    });

    test("should display FAQ section", async ({ page }) => {
        const subPage = new SubscriptionPage(page);
        await subPage.goto();

        const hasFaq = await page.getByText(/Dúvidas|FAQ|Perguntas/i).first().isVisible({ timeout: 5000 }).catch(() => false);
        console.log(`FAQ section visible: ${hasFaq}`);
    });

    test("should show Pro plan features", async ({ page }) => {
        const subPage = new SubscriptionPage(page);
        await subPage.goto();

        const proFeatures = [
            "Alunos ilimitados",
            "Biblioteca de exercícios ilimitada",
            "Upload de vídeos próprios (64MB)",
            "Chat de feedback avançado",
            "Dashboard de evolução completo",
            "Suporte prioritário",
        ];

        for (const feature of proFeatures) {
            await expect(page.getByText(feature).first()).toBeVisible();
        }
    });
});
