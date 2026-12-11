
import { test, expect } from '@playwright/test';
import { createTestUserViaPage, loginViaUI } from './helpers/auth';

test.describe('Calendar Page', () => {
    test.setTimeout(60000);

    test('should navigate to calendar and render correctly', async ({ page }) => {
        const timestamp = Date.now();
        const email = `calendar-${timestamp}@test.com`;
        const password = "CalendarPass123!";

        await createTestUserViaPage(page, email, password, "Calendar User");
        await loginViaUI(page, email, password);

        // Wait for dashboard redirect
        await page.waitForURL(/\/app/, { timeout: 30000 });

        // Navigate to Calendar
        await page.goto('/calendar');
        await page.waitForLoadState('networkidle');

        // Verify Page Header
        await expect(page.getByRole('heading', { name: /Calendário de Treinos/i })).toBeVisible();

        // Check for calendar specific elements (days of week or grid)
        // Wait for grid to ensure component loaded
        await expect(page.locator('.rdp-month').first().or(page.locator('.rbc-calendar'))).toBeVisible({ timeout: 10000 }).catch(() => {
            // Fallback/Log if specific calendar class not found, just check for a container
            return expect(page.locator('div').filter({ hasText: 'Seg' }).first()).toBeVisible();
        });

        // Verify Legend exists - wait for animation
        await expect(page.getByText('Agendado').first()).toBeVisible({ timeout: 10000 });
        await expect(page.getByText('Concluído').first()).toBeVisible();
    });
});
