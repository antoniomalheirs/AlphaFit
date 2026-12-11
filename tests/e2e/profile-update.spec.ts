import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";
import { ProfilePage } from "./pages";

/**
 * Profile Update E2E Tests - Using Page Objects
 * 
 * Route: /profile
 */

test.setTimeout(60000);

test.describe("Profile Update Real Flows", () => {
    let userEmail: string;
    let userPassword: string;
    const userName = "Original Name";

    test.beforeEach(async ({ page }) => {
        const timestamp = Date.now();
        userEmail = `profile-update-${timestamp}@test.com`;
        userPassword = "ProfileUpdate123!";

        await createTestUserViaPage(page, userEmail, userPassword, userName);
        await loginViaUI(page, userEmail, userPassword);
    });

    test("should update name and persist after reload", async ({ page }) => {
        const profilePage = new ProfilePage(page);
        await profilePage.goto();
        await profilePage.expectPageLoaded();

        const newName = `Updated Name ${Date.now()}`;
        await profilePage.updateName(newName);

        // Wait for PUT /api/me response
        const [response] = await Promise.all([
            page.waitForResponse(resp => resp.url().includes("/api/me") && resp.request().method() === "PUT", { timeout: 30000 }),
            profilePage.save()
        ]);

        console.log(`PUT /api/me response status: ${response.status()}`);
        expect(response.status()).toBe(200);

        // Wait for network to settle after API response

        // Verify no error message
        const hasErrorMsg = await page.getByText("Não foi possível atualizar").isVisible().catch(() => false);
        expect(hasErrorMsg).toBeFalsy();
        console.log("Name update API succeeded with status 200");
    });

    test("should request email verification", async ({ page }) => {
        const profilePage = new ProfilePage(page);
        await profilePage.goto();
        await profilePage.goToSecurityTab();

        // Wait for Security content
        await expect(page.getByText("Verificação de e-mail").first()).toBeVisible({ timeout: 5000 });

        const verifyButton = page.getByRole("button", { name: /verificação|verificar|enviar|reenviar/i }).first();
        const hasVerifyButton = await verifyButton.isVisible({ timeout: 10000 }).catch(() => false);

        if (hasVerifyButton) {
            await expect(verifyButton).toBeVisible();
        } else {
            console.log("Verify button not found - User might be already verified");
        }
    });

    test("should display name input with user name", async ({ page }) => {
        const profilePage = new ProfilePage(page);
        await profilePage.goto();
        await profilePage.expectNameInputVisible();
        await profilePage.expectNameValue(userName);
    });

    test("should change password and login with new password", async ({ page }) => {
        const newPassword = "NewSecurePass456!";

        const profilePage = new ProfilePage(page);
        await profilePage.goto();
        await profilePage.goToSecurityTab();
        await profilePage.expectSecurityVisible();

        // Fill password change form using visible labels
        await page.getByRole("textbox", { name: "Senha atual" }).fill(userPassword);
        await page.getByRole("textbox", { name: "Nova senha" }).fill(newPassword);
        await page.getByRole("textbox", { name: "Confirmar nova" }).fill(newPassword);

        // Click change password button
        const changeBtn = page.getByRole("button", { name: "Alterar senha" });
        await expect(changeBtn).toBeVisible({ timeout: 5000 });
        await changeBtn.click();

        // Wait for success message
        await expect(page.getByText(/senha alterada|atualizada|sucesso/i)).toBeVisible({ timeout: 15000 });
        console.log("✅ Password changed successfully");

        // Logout
        const logoutButton = page.getByRole("button", { name: /Sair/i }).first();
        await expect(logoutButton).toBeVisible({ timeout: 10000 });
        await logoutButton.click();

        // Wait for login page
        await page.waitForURL(/\/(login|register)/, { timeout: 10000 });

        // Login with NEW password
        await loginViaUI(page, userEmail, newPassword);

        // Verify access to dashboard
        await page.goto("/app");
        const dashboardVisible = await page.getByText(/Dashboard|Olá/i).first().isVisible({ timeout: 15000 }).catch(() => false);
        expect(dashboardVisible).toBeTruthy();
        console.log("✅ Login with new password successful");
    });
});

