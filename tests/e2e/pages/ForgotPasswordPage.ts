/**
 * Forgot Password Page Object
 * 
 * Route: /forgot-password
 */
import { expect } from "@playwright/test";
import { BasePage } from "./BasePage";

export class ForgotPasswordPage extends BasePage {
    // Selectors
    private readonly emailInput = () => this.page.getByPlaceholder("seuemail@exemplo.com");
    private readonly submitButton = () => this.page.getByRole("button", { name: "Enviar link de recuperação" });
    private readonly loginLink = () => this.page.getByRole("link", { name: "Voltar para o login" });

    async goto() {
        await this.page.goto("/forgot-password");
        await this.waitForLoad();
    }

    /**
     * Request password reset
     */
    async requestReset(email: string) {
        await this.emailInput().fill(email);
        await this.submitButton().click();
    }

    /**
     * Submit without email
     */
    async submitEmpty() {
        await this.submitButton().click();
    }

    /**
     * Navigate back to login
     */
    async goToLogin() {
        await this.loginLink().click();
        await this.expectUrl(/\/login/);
    }

    /**
     * Expect success message (doesn't confirm if email exists)
     */
    async expectSuccessMessage() {
        await expect(this.page.getByText("Se existir uma conta com este e-mail")).toBeVisible({ timeout: 15000 });
    }

    /**
     * Expect empty email error
     */
    async expectEmptyEmailError() {
        await expect(this.page.getByText("Informe um e-mail válido")).toBeVisible({ timeout: 5000 });
    }

    /**
     * Expect to be on forgot password page
     */
    async expectToBeOnForgotPasswordPage() {
        await expect(this.page.getByRole("heading", { name: "Recuperar senha" })).toBeVisible();
    }
}
