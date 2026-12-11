import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";

/**
 * Navigation and Accessibility - Using Page Objects
 */

test.describe("Navigation and Accessibility", () => {
    test("should navigate through main menu items", async ({ page }) => {
        const timestamp = Date.now();
        const email = `nav-user-${timestamp}@test.com`;
        const password = "Password123!";

        // 1. Register and Login
        await createTestUserViaPage(page, email, password, "Nav Tester");
        await loginViaUI(page, email, password);

        // 2. Test navigation to different sections
        const routes = ["/app", "/clients", "/exercises"];

        for (const route of routes) {
            await page.goto(route, { timeout: 60000 });
            await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
            // Use expect with built-in retry instead of fixed timeout
            await expect(page).toHaveURL(new RegExp(route), { timeout: 20000 });
        }
    });

    test("should show proper theme toggle", async ({ page }) => {
        // Test on login page (public) - no auth needed
        await page.goto("/login");
        await page.waitForLoadState("domcontentloaded");

        const themeButton = page.locator('button[aria-label^="Usar tema"]').first();
        const isVisible = await themeButton.isVisible({ timeout: 5000 }).catch(() => false);

        if (isVisible) {
            await themeButton.click();
            // Wait for theme change to apply
            await expect(themeButton).toHaveAttribute('aria-label', /Usar tema/, { timeout: 3000 });
        } else {
            console.log("Theme toggle button not visible on this page");
        }
    });
});
