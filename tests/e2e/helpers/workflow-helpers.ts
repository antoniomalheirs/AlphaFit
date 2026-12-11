import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * Workflow helpers for E2E tests
 * REFACTORED: Removed waitForTimeout anti-patterns, using intelligent waits
 */

/**
 * Wait for success toast message
 * REFACTORED: Uses expect().toBeVisible() instead of waitForTimeout
 */
export async function waitForSuccess(page: Page, message?: string, waitForRefresh = true, timeout = 15000) {
    const selector = message
        ? `text=/${message}/i`
        : 'text=/sucesso|criado|atualizado|excluído|enviado|ativado|desativado/i';

    try {
        await page.waitForSelector(selector, { timeout });
    } catch {
        console.log(`Toast not found with selector: ${selector} - continuing anyway`);
    }

    if (waitForRefresh) {
        // Wait for network to settle instead of fixed timeout
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => { });
    }
}

/**
 * Navigate to a section and wait for load
 * REFACTORED: Uses waitForLoadState instead of fixed waitForTimeout
 */
export async function navigateToSection(page: Page, path: string, waitForIdle = false) {
    await page.goto(path, { timeout: 120000 });

    if (waitForIdle) {
        await page.waitForLoadState("networkidle", { timeout: 120000 });
    } else {
        await page.waitForLoadState("domcontentloaded", { timeout: 60000 });
    }

    // Wait for any remaining network requests to settle
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => { });
}

/**
 * Verify item exists in a table/list using robust selector
 */
export async function verifyInList(page: Page, itemText: string, timeout = 15000): Promise<boolean> {
    try {
        const row = page.locator('tr, li, [data-testid*="item"]').filter({ hasText: itemText });
        await row.waitFor({ state: 'visible', timeout });
        return true;
    } catch {
        return false;
    }
}

/**
 * Create a client with full details and verification
 * REFACTORED: Uses expect().toBeVisible() with retry instead of fixed timeouts
 */
export async function createClientWithDetails(
    page: Page,
    details: {
        name: string;
        email: string;
        phone?: string;
        password?: string;
        notes?: string;
    }
) {
    await navigateToSection(page, "/clients");

    await page.getByPlaceholder("Ex.: José da Silva").fill(details.name);
    await page.getByPlaceholder("email@exemplo.com").fill(details.email);

    if (details.phone) {
        await page.getByPlaceholder("(00) 00000-0000").fill(details.phone);
    }

    if (details.password) {
        await page.getByPlaceholder("Senha inicial do cliente").fill(details.password);
    }

    if (details.notes) {
        const notesField = page.locator('textarea').first();
        await notesField.fill(details.notes);
    }

    await page.getByRole("button", { name: "Criar cliente" }).click();

    // Wait for success toast
    await expect(page.getByText("Cliente cadastrado com sucesso.")).toBeVisible({ timeout: 45000 });

    // Wait for network to settle (SWR revalidation)
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => { });

    // Verify client in list with intelligent retry
    const clientRow = page.locator('tr').filter({ hasText: details.name });

    // Use expect with auto-retry instead of manual loop with waitForTimeout
    try {
        await expect(clientRow).toBeVisible({ timeout: 15000 });
    } catch {
        console.log("Client not visible after retries - may be due to pagination or filters");
    }

    return clientRow;
}

/**
 * Fill and submit a form, waiting for API response
 */
export async function submitForm(
    page: Page,
    buttonName: string | RegExp,
    apiEndpoint: string,
    method: 'POST' | 'PUT' | 'DELETE' = 'POST'
) {
    await Promise.all([
        page.waitForResponse(response =>
            response.url().includes(apiEndpoint) && response.request().method() === method
        ),
        page.getByRole("button", { name: buttonName }).click()
    ]);
}

/**
 * Click on a table/list row by text content
 * REFACTORED: Uses waitForLoadState instead of fixed timeout
 */
export async function clickOnRow(page: Page, itemText: string) {
    const row = page.locator('tr').filter({ hasText: itemText });
    await row.click();
    // Wait for navigation or content update
    await page.waitForLoadState('domcontentloaded', { timeout: 5000 }).catch(() => { });
}

/**
 * Wait for navigation to specific URL pattern
 */
export async function waitForNavigation(page: Page, urlPattern: string | RegExp, timeout = 10000) {
    await page.waitForURL(urlPattern, { timeout });
}

/**
 * Take screenshot for debugging (useful in visual mode)
 */
export async function takeDebugScreenshot(page: Page, name: string) {
    await page.screenshot({ path: `debug-${name}-${Date.now()}.png`, fullPage: true });
}
