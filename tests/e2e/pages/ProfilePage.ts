/**
 * Profile Page Object
 * 
 * Route: /profile
 */
import { expect } from "@playwright/test";
import { BasePage } from "./BasePage";

export class ProfilePage extends BasePage {
    // Selectors
    private readonly nameInput = () => this.page.getByLabel("Nome completo");
    private readonly saveButton = () => this.page.getByRole("button", { name: "Salvar alterações" });
    private readonly securityTab = () => this.page.getByRole("button").filter({ hasText: /Seg/i }).first();
    private readonly currentPasswordInput = () => this.page.locator("#currentPwd");
    private readonly newPasswordInput = () => this.page.locator("#newPwd");

    async goto() {
        await this.page.goto("/profile", { timeout: 60000 });
        await this.waitForLoad();
    }

    /**
     * Expect to be on profile page
     */
    async expectPageLoaded() {
        await this.expectUrl(/\/profile/);
        await expect(this.page.getByText("Informações básicas").first()).toBeVisible({ timeout: 15000 });
    }

    /**
     * Expect name input visible
     */
    async expectNameInputVisible() {
        await expect(this.nameInput()).toBeVisible({ timeout: 15000 });
    }

    /**
     * Get current name value
     */
    async getNameValue() {
        return await this.nameInput().inputValue();
    }

    /**
     * Update name
     */
    async updateName(newName: string) {
        await this.nameInput().clear();
        await this.nameInput().fill(newName);
    }

    /**
     * Click save button
     */
    async save() {
        await expect(this.saveButton()).toBeVisible({ timeout: 15000 });
        await this.saveButton().click();
    }

    /**
     * Navigate to security tab
     */
    async goToSecurityTab() {
        await expect(this.securityTab()).toBeVisible({ timeout: 10000 });
        await this.securityTab().click();
    }

    /**
     * Expect security section visible
     */
    async expectSecurityVisible() {
        await expect(this.page.getByText("Alterar senha").first()).toBeVisible({ timeout: 15000 });
        await expect(this.currentPasswordInput()).toBeVisible();
        await expect(this.newPasswordInput()).toBeVisible();
    }

    /**
     * Expect email visible
     */
    async expectEmailVisible(email: string) {
        await expect(this.page.getByText(email).first()).toBeVisible();
    }

    /**
     * Expect name value
     */
    async expectNameValue(expectedName: string) {
        await expect(this.nameInput()).toHaveValue(expectedName);
    }
}
