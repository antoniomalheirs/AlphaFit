import { test as base, Page, expect } from "@playwright/test";

/**
 * Helper to create a PUBLIC exercise template via API
 * Uses page.request to make authenticated API call with session cookies
 */
export async function createPublicExerciseViaAPI(
    page: Page,
    name: string,
    primaryMuscle: string = "OUTRO"
): Promise<{ id: number; name: string }> {
    const response = await page.request.post("/api/exercise-templates", {
        data: {
            name,
            primaryMuscle,
            isPublic: true,
        },
    });

    if (!response.ok()) {
        const errorText = await response.text();
        throw new Error(`Failed to create exercise: ${response.status()} - ${errorText}`);
    }

    const result = await response.json();
    return result.item || result;
}

/**
 * Helper to create a test user via registration page
 * IMPORTANT: Selectors match the EXACT placeholders in src/app/(public)/register/page.tsx
 * REFACTORED: Removed waitForTimeout anti-patterns, using intelligent waits
 */
export async function createTestUserViaPage(
    page: Page,
    email: string,
    password: string,
    name: string = "E2E Test User"
): Promise<void> {
    const maxRetries = 5;
    let currentEmail = email;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        console.log(`Registration attempt ${attempt}/${maxRetries} with email: ${currentEmail}`);

        // Progressive delay between retries using waitForLoadState instead of fixed timeout
        if (attempt > 1) {
            // Wait for network to be idle before retry (smarter than fixed timeout)
            await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => { });
        }

        // Go to register page
        await page.goto("/register");
        await page.waitForLoadState("domcontentloaded");
        // Let the client form hydrate before filling controlled React inputs.
        await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => { });

        // Fill registration form - EXACT placeholders from src/app/(public)/register/page.tsx
        await page.getByPlaceholder("Seu nome").fill(name);
        await page.getByPlaceholder("voce@exemplo.com").fill(currentEmail);
        const passwordInput = page.getByPlaceholder("Mínimo 8 caracteres, letra, número e símbolo");
        await passwordInput.fill(password);
        await expect(page.getByPlaceholder("voce@exemplo.com")).toHaveValue(currentEmail);
        await expect(passwordInput).toHaveValue(password);

        // Click create account button
        await page.getByRole("button", { name: "Criar conta" }).click();

        try {
            // Wait for either success redirect OR error message
            const result = await Promise.race([
                // Success: redirected to login or app
                page.waitForURL(/\/(login|app)/, { timeout: 30000 }).then(() => 'success'),

                // Success message visible
                page.locator('text=Conta criada! Redirecionando…').waitFor({ timeout: 30000 }).then(() => 'success_message'),

                // Error: account creation failed
                page.locator('text=Não foi possível criar a conta').waitFor({ timeout: 30000 }).then(() => 'error'),
                page.locator('text=e-mail já está cadastrado').waitFor({ timeout: 30000 }).then(() => 'email_exists'),
                page.locator('text=política de segurança').waitFor({ timeout: 30000 }).then(() => 'weak_password'),
                page.locator('text=Muitas tentativas').waitFor({ timeout: 30000 }).then(() => 'rate_limit'),
            ]);

            if (result === 'success') {
                console.log("Successfully registered and redirected");
                return;
            }

            if (result === 'success_message') {
                console.log("Registration success message visible, waiting for redirect...");
                await page.waitForURL(/\/login/, { timeout: 15000 });
                return;
            }

            if (result === 'weak_password') {
                throw new Error("Registration failed: Password does not meet security policy");
            }

            if (result === 'rate_limit') {
                throw new Error("Registration failed: Rate limited");
            }

            // error or email_exists - retry with new email
            console.log(`Registration error on attempt ${attempt}, will retry with new email...`);

        } catch {
            // Timeout - check current state
            if (page.url().includes('/login') || page.url().includes('/app')) {
                console.log("Registration succeeded (detected after timeout)");
                return;
            }

            // Check if "Criando..." button is still visible (still processing)
            const creatingButton = page.getByRole("button", { name: "Criando…" });
            if (await creatingButton.isVisible({ timeout: 500 }).catch(() => false)) {
                // Wait for it to complete
                await expect(creatingButton).not.toBeVisible({ timeout: 15000 });
                if (page.url().includes('/login') || page.url().includes('/app')) {
                    return;
                }
            }
        }

        // Generate new email for retry
        if (attempt < maxRetries) {
            const retryTimestamp = Date.now();
            currentEmail = email.replace('@', `-retry${attempt}-${retryTimestamp}@`);
            console.log(`Retry with new email: ${currentEmail}`);
        }
    }

    throw new Error(`Registration failed after ${maxRetries} attempts. Last email: ${currentEmail}, Current URL: ${page.url()}`);
}

/**
 * Helper to login via UI
 * REFACTORED: Uses Playwright's native waits instead of waitForTimeout
 */
export async function loginViaUI(page: Page, email: string, password: string) {
    // Keep this unrelated login reward from covering controls in authenticated flows.
    await page.route("**/api/me/daily-bonus", (route) => route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ canClaim: false }),
    }));

    // Ensure we're on login page
    if (!page.url().includes('/login')) {
        await page.goto('/login');
    }
    // Some registration flows establish a session and redirect straight to /app.
    if (page.url().includes('/app')) return;
    await page.waitForLoadState("domcontentloaded");

    const maxRetries = 3;
    const loginTimeout = 15000;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        console.log(`Login attempt ${attempt}/${maxRetries}...`);

        // Fill login form
        await page.getByPlaceholder("seuemail@exemplo.com").fill(email);
        await page.getByPlaceholder("Sua senha").fill(password);

        // Click login button
        const loginButton = page.getByRole("button", { name: "Entrar" });
        await expect(loginButton).toBeEnabled();
        await loginButton.click();

        try {
            // Wait for EITHER redirect to /app OR error message
            const result = await Promise.race([
                // Success: redirected to /app
                page.waitForURL(/\/app/, { timeout: loginTimeout }).then(() => 'success'),

                // Error: credential error shown
                page.locator('text=E-mail ou senha inválidos.').waitFor({ timeout: loginTimeout }).then(() => 'invalid_credentials'),
            ]);

            if (result === 'success') {
                console.log(`Login succeeded on attempt ${attempt}`);
                return;
            }

            if (result === 'invalid_credentials') {
                if (attempt < maxRetries) {
                    console.log(`Invalid credentials on attempt ${attempt}, may be DB sync issue, retrying...`);
                    // Wait for network to be idle before retry
                    await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => { });
                    await page.goto('/login');
                    await page.waitForLoadState('domcontentloaded');
                    continue;
                }
                throw new Error("Login failed: Invalid credentials after all retries");
            }
        } catch (error: any) {
            // Timeout or other error
            if (error.message?.includes('Timeout')) {
                console.log(`Login attempt ${attempt} timed out`);

                // Check if we actually made it to /app
                if (page.url().includes('/app')) {
                    console.log(`Actually on /app after timeout, login succeeded`);
                    return;
                }

                if (attempt < maxRetries) {
                    console.log(`Retrying login...`);
                    continue;
                }
            }
            throw error;
        }
    }

    throw new Error(`Login failed after ${maxRetries} attempts. Current URL: ${page.url()}`);
}

/**
 * Extended test with authenticated context
 * REFACTORED: Uses waitForLoadState instead of fixed timeout
 */
export const test = base.extend<{
    authenticatedPage: Page;
    testEmail: string;
    testPassword: string;
}>({
    testEmail: async ({ }, use) => {
        const timestamp = Date.now();
        const email = `e2e-test-${timestamp}@test.com`;
        await use(email);
    },

    testPassword: async ({ }, use) => {
        await use("Password123!");
    },

    authenticatedPage: async ({ page, testEmail, testPassword }, use) => {
        // Create user via registration page with retry logic
        await createTestUserViaPage(page, testEmail, testPassword, "E2E Test User");

        // Wait for network to be idle before login (smarter than fixed 2s timeout)
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => { });

        // Login (already on /login page after registration)
        await loginViaUI(page, testEmail, testPassword);

        // Provide the authenticated page
        await use(page);
    },
});

export { expect } from "@playwright/test";
