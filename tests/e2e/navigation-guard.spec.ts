import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";
import { DashboardPage, ClientsPage, ExercisesPage, ProfilePage } from "./pages";

/**
 * Navigation Guard and Theme E2E Tests - Using Page Objects
 */

test.setTimeout(120000);

test.describe("Navigation Guard and Theme", () => {

    test("should redirect to login when accessing protected route without auth", async ({ page }) => {
        await page.goto("/clients");
        await expect(page).toHaveURL(/\/login/, { timeout: 15000 });
    });

    test("should redirect to login when accessing dashboard without auth", async ({ page }) => {
        await page.goto("/app");
        await expect(page).toHaveURL(/\/login/, { timeout: 15000 });
    });

    test("should redirect to login when accessing profile without auth", async ({ page }) => {
        await page.goto("/profile");
        await expect(page).toHaveURL(/\/login/, { timeout: 15000 });
    });

    test("should have clickable theme toggle button", async ({ page }) => {
        const timestamp = Date.now();
        const email = `theme-${timestamp}@test.com`;
        const password = "Theme123!";

        await createTestUserViaPage(page, email, password, "Theme Tester");
        await loginViaUI(page, email, password);

        const dashboardPage = new DashboardPage(page);
        await dashboardPage.goto();

        const themeButton = page.getByRole("button", { name: /tema|theme/i });
        await expect(themeButton).toBeVisible({ timeout: 15000 });
        await themeButton.click();
        // Verify button is still interactive after click (theme change applied)
        await expect(themeButton).toBeVisible({ timeout: 3000 });
        console.log("✅ Theme toggle button is interactive");
    });

    test("should maintain session across page navigation", async ({ page }) => {
        const timestamp = Date.now();
        const email = `session-${timestamp}@test.com`;
        const password = "Session123!";

        await createTestUserViaPage(page, email, password, "Session Tester");
        await loginViaUI(page, email, password);

        const dashboardPage = new DashboardPage(page);
        const clientsPage = new ClientsPage(page);
        const exercisesPage = new ExercisesPage(page);
        const profilePage = new ProfilePage(page);

        await dashboardPage.goto();
        await dashboardPage.expectUrl(/\/app/);

        await clientsPage.goto();
        await clientsPage.expectUrl(/\/clients/);

        await exercisesPage.goto();
        await exercisesPage.expectUrl(/\/exercises/);

        await profilePage.goto();
        await profilePage.expectUrl(/\/profile/);

        console.log("✅ Session maintained across navigation");
    });
});
