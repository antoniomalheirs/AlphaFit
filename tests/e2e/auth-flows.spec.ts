import { test, expect } from "@playwright/test";
import { LoginPage, RegisterPage, ForgotPasswordPage } from "./pages";
import { createTestUserViaPage } from "./helpers/auth";

/**
 * Authentication Flows E2E Tests - Using Page Objects
 * 
 * Routes: /register, /forgot-password, /login
 */

test.describe("Authentication Flows", () => {

    // ========== USER REGISTRATION ==========

    test.describe("User Registration", () => {

        test("should register new user and redirect to login", async ({ page }) => {
            test.setTimeout(120000); // Registration can be slow with retries
            const timestamp = Date.now();
            const email = `register-test-${timestamp}@test.com`;
            const password = "TestPassword123!";
            const name = "Test User Registration";

            // Use the proven helper with retry logic
            await createTestUserViaPage(page, email, password, name);

            // Verify we ended up on /login page
            expect(page.url()).toContain('/login');
        });

        test("should show error for short password", async ({ page }) => {
            const registerPage = new RegisterPage(page);
            await registerPage.goto();

            await registerPage.fillForm("Test", "test@example.com", "123");
            await registerPage.submit();
            await registerPage.expectShortPasswordError();
        });

        test("should show error for missing email", async ({ page }) => {
            const registerPage = new RegisterPage(page);
            await registerPage.goto();

            await page.getByPlaceholder("Mínimo 6 caracteres").fill("ValidPassword123!");
            await registerPage.submit();
            await registerPage.expectMissingEmailError();
        });

        test("should navigate from register to login via link", async ({ page }) => {
            const registerPage = new RegisterPage(page);
            await registerPage.goto();
            await registerPage.goToLogin();
        });
    });

    // ========== PASSWORD RESET ==========

    test.describe("Password Reset", () => {

        test("should display forgot password page correctly", async ({ page }) => {
            const forgotPage = new ForgotPasswordPage(page);
            await forgotPage.goto();
            await forgotPage.expectToBeOnForgotPasswordPage();
        });

        test("should show success message after requesting password reset", async ({ page }) => {
            const forgotPage = new ForgotPasswordPage(page);
            await forgotPage.goto();
            await forgotPage.requestReset("existing-user@test.com");
            await forgotPage.expectSuccessMessage();
        });

        test("should show error for empty email", async ({ page }) => {
            const forgotPage = new ForgotPasswordPage(page);
            await forgotPage.goto();
            await forgotPage.submitEmpty();
            await forgotPage.expectEmptyEmailError();
        });

        test("should navigate back to login from forgot password", async ({ page }) => {
            const forgotPage = new ForgotPasswordPage(page);
            await forgotPage.goto();
            await forgotPage.goToLogin();
        });
    });

    // ========== LOGIN FLOW ==========

    test.describe("Login Flow", () => {

        test("should show error for invalid credentials", async ({ page }) => {
            const loginPage = new LoginPage(page);
            await loginPage.goto();
            await loginPage.login("nonexistent@test.com", "wrongpassword123");
            await loginPage.expectInvalidCredentialsError();
        });

        test("should navigate to registration from login", async ({ page }) => {
            const loginPage = new LoginPage(page);
            await loginPage.goto();
            await loginPage.goToRegister();
        });

        test("should navigate to forgot password from login", async ({ page }) => {
            const loginPage = new LoginPage(page);
            await loginPage.goto();
            await loginPage.goToForgotPassword();
        });
    });
});
