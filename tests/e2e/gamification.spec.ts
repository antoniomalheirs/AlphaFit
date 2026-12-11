
import { test, expect } from '@playwright/test';
import { createTestUserViaPage, loginViaUI } from './helpers/auth';

test.describe('Gamification Features', () => {
    test.setTimeout(60000);

    test('should navigate to achievements page and show badges', async ({ page }) => {
        const timestamp = Date.now();
        const email = `gamification-${timestamp}@test.com`;
        const password = "GamePass123!";

        await createTestUserViaPage(page, email, password, "Gamer User");
        await loginViaUI(page, email, password);

        // Wait for dashboard
        await page.waitForURL(/\/app/, { timeout: 30000 });

        // Navigate to Achievements (Conquistas)
        await page.goto('/conquistas');
        await page.waitForLoadState('networkidle');

        // Check title
        await expect(page.getByRole('heading', { name: /Conquistas/i })).toBeVisible({ timeout: 10000 });

        // Check if badges grid is present (looking for badge images or containers)
        // Adjust selectors based on actual UI implementation
        const badges = page.locator('.grid').first(); // Assuming badges are in a grid
        await expect(badges).toBeVisible();

        // Check for XP/Level info which usually is on this page too
        await expect(page.getByText(/Nível|Level/i).first()).toBeVisible();
    });

    test('should navigate to leaderboard page and show ranking', async ({ page }) => {
        const timestamp = Date.now();
        const email = `leaderboard-${timestamp}@test.com`;
        const password = "LeaderPass123!";

        await createTestUserViaPage(page, email, password, "Leader User");
        await loginViaUI(page, email, password);

        // Wait for dashboard
        await page.waitForURL(/\/app/, { timeout: 30000 });

        // Navigate to Leaderboard
        await page.goto('/leaderboard');
        await page.waitForLoadState('networkidle');

        // Check title
        await expect(page.getByRole('heading', { name: /Ranking|Leaderboard/i })).toBeVisible({ timeout: 10000 });

        // Check for current user within the ranking list
        // Assuming the list has user names
        await expect(page.getByText("Leader User")).toBeVisible();
    });
});
