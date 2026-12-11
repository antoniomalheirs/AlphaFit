/**
 * Login Page Object
 * 
 * Route: /login
 */
import { expect } from "@playwright/test";
import { BasePage } from "./BasePage";

export class LoginPage extends BasePage {
    // Selectors
    private readonly emailInput = () => this.page.getByPlaceholder("seuemail@exemplo.com");
    private readonly passwordInput = () => this.page.getByPlaceholder("Sua senha");
    private readonly loginButton = () => this.page.getByRole("button", { name: "Entrar" });
    private readonly registerLink = () => this.page.getByRole("link", { name: /criar conta|cadastr/i });
    private readonly forgotPasswordLink = () => this.page.getByRole("link", { name: /Esqueceu a senha/i });

    async goto() {
        await this.page.goto("/login");
        await this.waitForLoad();
    }

    /**
     * Fill login form
     */
    async fillForm(email: string, password: string) {
        await this.emailInput().fill(email);
        await this.passwordInput().fill(password);
    }

    /**
     * Click login button
     */
    async submit() {
        await expect(this.loginButton()).toBeEnabled();
        await this.loginButton().click();
    }

    /**
     * Complete login flow
     */
    async login(email: string, password: string) {
        await this.fillForm(email, password);
        await this.submit();
    }

    /**
     * Login and wait for redirect to /app
     */
    async loginAndWaitForApp(email: string, password: string) {
        await this.login(email, password);
        await this.page.waitForURL(/\/app/, { timeout: 30000 });
    }

    /**
     * Navigate to registration page
     */
    async goToRegister() {
        await this.registerLink().click();
        await this.expectUrl(/\/register/);
    }

    /**
     * Navigate to forgot password page
     */
    async goToForgotPassword() {
        await this.forgotPasswordLink().click();
        await this.expectUrl(/\/forgot-password/);
    }

    /**
     * Expect invalid credentials error
     */
    async expectInvalidCredentialsError() {
        await expect(this.page.getByText(/E-mail ou senha inválidos/)).toBeVisible({ timeout: 15000 });
    }

    /**
     * Expect to be on login page
     */
    async expectToBeOnLoginPage() {
        await expect(this.page.getByRole("heading", { name: /Entrar|Login/i })).toBeVisible();
    }
}
