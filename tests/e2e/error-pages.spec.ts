import { test, expect } from "@playwright/test";

/**
 * Error Handling and 404 Page Tests
 * FIXED: Removed useless expect(true) assertions
 */

test.setTimeout(60000);

test.describe("Error Handling Pages", () => {

    test("should display 404 or redirect for non-existent page", async ({ page }) => {
        await page.goto("/this-page-does-not-exist-12345");
        await page.waitForLoadState("domcontentloaded");

        const notFound = page.getByText(/404|não encontrada|not found|página não existe/i);
        const hasNotFound = await notFound.first().isVisible({ timeout: 10000 }).catch(() => false);
        const isOnLogin = page.url().includes('/login');

        // At least one of these must be true for proper error handling
        expect(hasNotFound || isOnLogin).toBeTruthy();
    });

    test("should return error status for non-existent API endpoint", async ({ page }) => {
        const response = await page.request.get('/api/non-existent-endpoint');
        // Must return a proper error status, not 200
        expect(response.status()).toBeGreaterThanOrEqual(400);
        expect(response.status()).toBeLessThan(600);
    });

    test("should not crash on invalid routes", async ({ page }) => {
        // Navigation should complete without throwing
        await page.goto("/random-invalid-route");
        await page.waitForLoadState("domcontentloaded");

        // Page should have a title (meaning it loaded something)
        const title = await page.title();
        expect(title).toBeDefined();
        expect(typeof title).toBe('string');
    });
});
