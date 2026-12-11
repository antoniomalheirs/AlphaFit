import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";
import { ProfilePage } from "./pages";

/**
 * Profile Settings Workflow - Using Page Objects
 * 
 * Route: /profile
 */

test.describe("Profile Settings Workflow", () => {

    test("should display user profile information", async ({ page }) => {
        const timestamp = Date.now();
        const email = `profile-info-${timestamp}@test.com`;
        const password = "ProfileInfoPass123!";
        const userName = "Profile Info Tester";

        await createTestUserViaPage(page, email, password, userName);
        await loginViaUI(page, email, password);

        const profilePage = new ProfilePage(page);
        await profilePage.goto();
        await profilePage.expectPageLoaded();
        await profilePage.expectEmailVisible(email);
    });

    test("should have name input field", async ({ page }) => {
        const timestamp = Date.now();
        const email = `profile-name-${timestamp}@test.com`;
        const password = "ProfileNamePass123!";

        await createTestUserViaPage(page, email, password, "Profile Name Tester");
        await loginViaUI(page, email, password);

        const profilePage = new ProfilePage(page);
        await profilePage.goto();
        await profilePage.expectNameInputVisible();
        await profilePage.expectNameValue("Profile Name Tester");
    });

    test("should have password change section", async ({ page }) => {
        const timestamp = Date.now();
        const email = `profile-pwd-${timestamp}@test.com`;
        const password = "ProfilePwdPass123!";

        await createTestUserViaPage(page, email, password, "Profile Password Tester");
        await loginViaUI(page, email, password);

        const profilePage = new ProfilePage(page);
        await profilePage.goto();
        await profilePage.goToSecurityTab();
        await profilePage.expectSecurityVisible();
    });

    test("should have save button", async ({ page }) => {
        const timestamp = Date.now();
        const email = `profile-save-${timestamp}@test.com`;
        const password = "ProfileSavePass123!";

        await createTestUserViaPage(page, email, password, "Profile Save Tester");
        await loginViaUI(page, email, password);

        const profilePage = new ProfilePage(page);
        await profilePage.goto();
        await expect(page.getByRole("button", { name: "Salvar alterações" })).toBeVisible({ timeout: 15000 });
    });
});
