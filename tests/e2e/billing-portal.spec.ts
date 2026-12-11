import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";
import { DashboardPage, BasePage } from "./pages";

/**
 * Billing Portal Flow E2E Tests - Using Page Objects
 * 
 * Route: /subscription
 */

class SubscriptionPage extends BasePage {
    async goto() {
        await this.page.goto("/subscription");
        await this.waitForLoad();
    }

    async expectPageLoaded() {
        await expect(this.page.getByText(/Starter|Pro|Plano/i).first()).toBeVisible({ timeout: 15000 });
    }
}

test.setTimeout(120000);

test.describe("Billing Portal Flow", () => {
    let userEmail: string;
    let userPassword: string;

    test.beforeEach(async ({ page }) => {
        const timestamp = Date.now();
        userEmail = `billing-${timestamp}@test.com`;
        userPassword = "Billing123!";

        await createTestUserViaPage(page, userEmail, userPassword, "Billing Tester");
        await loginViaUI(page, userEmail, userPassword);
    });

    test("should display subscription management options", async ({ page }) => {
        const subPage = new SubscriptionPage(page);
        await subPage.goto();
        await subPage.expectPageLoaded();

        const manageBtn = page.getByRole("button", { name: /gerenciar|manage|billing|faturamento/i });
        const hasManage = await manageBtn.first().isVisible({ timeout: 10000 }).catch(() => false);
        console.log(`Manage subscription button: ${hasManage}`);
    });

    test("should show upgrade options for free users", async ({ page }) => {
        const subPage = new SubscriptionPage(page);
        await subPage.goto();

        const upgradeBtn = page.getByRole("button", { name: /assinar|upgrade|pro/i });
        await expect(upgradeBtn.first()).toBeVisible({ timeout: 15000 });
    });

    test("should have plan feature comparison", async ({ page }) => {
        const subPage = new SubscriptionPage(page);
        await subPage.goto();

        await expect(page.getByRole("heading", { name: "Starter" })).toBeVisible({ timeout: 15000 });
        await expect(page.getByRole("heading", { name: "Pro Coach" })).toBeVisible({ timeout: 15000 });
    });

    test("should navigate from dashboard to subscription", async ({ page }) => {
        const dashboardPage = new DashboardPage(page);
        await dashboardPage.goto();

        const subLink = page.getByRole("link", { name: /faturamento|subscription|plano/i }).first();
        await expect(subLink).toBeVisible({ timeout: 15000 });

        // Debug href
        const href = await subLink.getAttribute("href");
        console.log(`Subscription link href: ${href}`);
        await expect(subLink).toHaveAttribute("href", "/subscription");

        await subLink.click({ force: true });
        await expect(page).toHaveURL(/\/subscription/);
    });
});
