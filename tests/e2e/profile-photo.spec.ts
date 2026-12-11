import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";
import { ProfilePage } from "./pages";

/**
 * Profile Photo Persistence Test
 * Uses URL link method instead of UploadThing to avoid third-party dependencies
 */
test.describe("Profile Photo", () => {
    test.setTimeout(90000);

    test("should update profile photo via URL and persist after reload", async ({ page }) => {
        const timestamp = Date.now();
        const email = `photo-test-${timestamp}@test.com`;
        const password = "PhotoPass123!";
        const userName = "Photo User";

        // Use a real public image URL for testing
        const testImageUrl = "https://picsum.photos/200";

        // 1. Setup User
        await createTestUserViaPage(page, email, password, userName);
        await loginViaUI(page, email, password);

        // 2. Go to Profile
        const profilePage = new ProfilePage(page);
        await profilePage.goto();
        await profilePage.expectPageLoaded();

        // 3. Switch to "Link" tab for image
        const linkTab = page.getByRole("button", { name: "Link" });
        await expect(linkTab).toBeVisible();
        await linkTab.click();

        // 4. Fill image URL
        const urlInput = page.getByPlaceholder("https://...");
        await expect(urlInput).toBeVisible();
        await urlInput.fill(testImageUrl);

        // 5. Save Changes
        const saveBtn = page.getByRole("button", { name: "Salvar alterações" });
        await saveBtn.click();

        // 6. Wait for Server Save
        await expect(page.getByText("Perfil atualizado com sucesso")).toBeVisible({ timeout: 15000 });
        console.log("✅ Profile saved with image URL");

        // 7. Reload Page
        await page.reload();
        await page.waitForLoadState('networkidle');

        // 8. Verify Persistence - check that image URL field still has the URL
        await expect(linkTab).toBeVisible();
        await linkTab.click();

        const urlInputReloaded = page.getByPlaceholder("https://...");
        await expect(urlInputReloaded).toBeVisible();
        const savedUrl = await urlInputReloaded.inputValue();

        expect(savedUrl).toBe(testImageUrl);
        console.log("✅ Profile photo URL persisted after reload");
    });
});
