import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";
import { ClientsPage } from "./pages";

/**
 * Client Management E2E Tests - Using Page Objects
 * 
 * Route: /clients
 */

test.setTimeout(120000);

test.describe("Client Management", () => {
    let userEmail: string;
    let userPassword: string;

    test.beforeEach(async ({ page }) => {
        const timestamp = Date.now();
        userEmail = `client-mgmt-${timestamp}@test.com`;
        userPassword = "ClientMgmt123!";

        await createTestUserViaPage(page, userEmail, userPassword, "Client Manager");
        await loginViaUI(page, userEmail, userPassword);
    });

    test("should display clients page with header", async ({ page }) => {
        const clientsPage = new ClientsPage(page);
        await clientsPage.goto();
        await clientsPage.expectPageLoaded();
        await expect(page.getByText("Gestão de alunos").first()).toBeVisible();
    });

    test("should show empty state for new user", async ({ page }) => {
        const clientsPage = new ClientsPage(page);
        await clientsPage.goto();
        await clientsPage.expectEmptyState();
    });

    test("should have add client button", async ({ page }) => {
        const clientsPage = new ClientsPage(page);
        await clientsPage.goto();
        await clientsPage.clickAddClient();
    });

    test("should open client form when clicking add button", async ({ page }) => {
        const clientsPage = new ClientsPage(page);
        await clientsPage.goto();
        await clientsPage.clickAddClient();
        await clientsPage.expectFormVisible();
    });
});
