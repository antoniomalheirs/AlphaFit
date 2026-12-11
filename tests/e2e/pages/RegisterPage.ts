/**
 * Register Page Object
 * 
 * Route: /register
 */
import { expect } from "@playwright/test";
import { BasePage } from "./BasePage";

export class RegisterPage extends BasePage {
    // Selectors
    private readonly nameInput = () => this.page.getByPlaceholder("Seu nome");
    private readonly emailInput = () => this.page.getByPlaceholder("voce@exemplo.com");
    private readonly passwordInput = () => this.page.getByPlaceholder("Mínimo 6 caracteres");
    private readonly submitButton = () => this.page.getByRole("button", { name: "Criar conta" });
    private readonly loginLink = () => this.page.getByRole("link", { name: /já tenho conta|entrar|login/i });

    async goto() {
        await this.page.goto("/register");
        await this.waitForLoad();
    }

    /**
     * Fill registration form
     */
    async fillForm(name: string, email: string, password: string) {
        await this.nameInput().fill(name);
        await this.emailInput().fill(email);
        await this.passwordInput().fill(password);
    }

    /**
     * Submit registration
     */
    async submit() {
        await this.submitButton().click();
    }

    /**
     * Complete registration flow
     */
    async register(name: string, email: string, password: string) {
        await this.fillForm(name, email, password);
        await this.submit();
    }

    /**
     * Register and wait for redirect to login
     */
    async registerAndWaitForLogin(name: string, email: string, password: string) {
        await this.register(name, email, password);

        // Wait for button to show loading state ("Criando...")
        await expect(this.page.getByRole("button", { name: /Criando/i })).toBeVisible({ timeout: 10000 }).catch(() => { });

        // App redirects directly to /login after successful registration
        await this.page.waitForURL(/\/login/, { timeout: 90000 });
    }

    /**
     * Navigate to login page
     */
    async goToLogin() {
        await this.loginLink().click();
        await this.expectUrl(/\/login/);
    }

    /**
     * Expect password too short error
     */
    async expectShortPasswordError() {
        await expect(this.page.getByText(/Senha: 6\+ caracteres|Sua senha deve ter/)).toBeVisible({ timeout: 5000 });
    }

    /**
     * Expect missing email error
     */
    async expectMissingEmailError() {
        await expect(this.page.getByText("Informe email e senha")).toBeVisible({ timeout: 5000 });
    }

    /**
     * Expect to be on register page
     */
    async expectToBeOnRegisterPage() {
        await expect(this.page.getByRole("heading", { name: "Criar conta" })).toBeVisible();
    }
}
