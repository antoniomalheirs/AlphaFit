import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";
import { ClientsPage } from "./pages";

test.setTimeout(120000);

/**
 * Client Full CRUD Operations - Using Page Objects
 * 
 * Tests client management: Create, Edit, Deactivate, Reactivate, Delete
 */

test.describe("Client Full CRUD Operations", () => {

    test("should create and then edit a client", async ({ page }) => {
        const timestamp = Date.now();
        const email = `crud-edit-${timestamp}@test.com`;
        const password = "CrudEdit123!";
        const originalName = `Edit Client ${timestamp}`;
        const updatedName = `Updated ${timestamp}`;

        await createTestUserViaPage(page, email, password, "CRUD Tester");
        await loginViaUI(page, email, password);

        const clientsPage = new ClientsPage(page);
        await clientsPage.goto();

        // Create client with password field
        await clientsPage.clickAddClient();
        await page.getByPlaceholder("Ex.: José da Silva").fill(originalName);
        await page.getByPlaceholder("email@exemplo.com").fill(`client-${timestamp}@test.com`);
        await page.getByPlaceholder("(00) 00000-0000").fill("11999998888");
        await page.getByPlaceholder("Senha para o cliente").fill("ClientPass123!");
        await page.getByRole("button", { name: "Cadastrar Cliente" }).click();

        await clientsPage.expectClientCreated();
        console.log("✅ Client created successfully");

        // Wait for network and reload
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => { });
        await page.reload();
        await page.waitForLoadState("domcontentloaded");

        // Edit client
        const editButton = page.getByRole('button', { name: "Editar" }).first();
        await expect(editButton).toBeVisible({ timeout: 15000 });
        await editButton.click();
        console.log("✅ Edit button clicked");

        // Wait for edit form to appear
        await expect(page.getByPlaceholder("Ex: João Silva")).toBeVisible({ timeout: 5000 });
        await page.getByPlaceholder("Ex: João Silva").fill(updatedName);

        const saveButton = page.getByRole("button", { name: "Salvar Alterações" });
        await expect(saveButton).toBeVisible({ timeout: 5000 });
        await saveButton.click();

        await expect(page.getByText("Cliente atualizado com sucesso")).toBeVisible({ timeout: 30000 });
        console.log("✅ Client updated successfully");
    });

    test("should deactivate and reactivate a client", async ({ page }) => {
        const timestamp = Date.now();
        const email = `crud-toggle-${timestamp}@test.com`;
        const password = "CrudToggle123!";
        const clientName = `Toggle Client ${timestamp}`;

        await createTestUserViaPage(page, email, password, "Toggle Tester");
        await loginViaUI(page, email, password);

        const clientsPage = new ClientsPage(page);
        await clientsPage.goto();

        // Create client
        await clientsPage.clickAddClient();
        await page.getByPlaceholder("Ex.: José da Silva").fill(clientName);
        await page.getByPlaceholder("email@exemplo.com").fill(`toggle-${timestamp}@test.com`);
        await page.getByPlaceholder("(00) 00000-0000").fill("11888887777");
        await page.getByPlaceholder("Senha para o cliente").fill("TogglePass123!");
        await page.getByRole("button", { name: "Cadastrar Cliente" }).click();
        await clientsPage.expectClientCreated();

        // Wait for network and reload
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => { });
        await page.reload();
        await page.waitForLoadState("domcontentloaded");

        // Deactivate
        const deactivateButton = page.locator('button[title="Desativar"]').first();
        await expect(deactivateButton).toBeVisible({ timeout: 15000 });
        await deactivateButton.click();
        await expect(page.getByText("Cliente desativado")).toBeVisible({ timeout: 30000 });
        console.log("✅ Client deactivated");

        // Wait for UI to update before reactivating
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => { });

        // Reactivate
        const activateButton = page.locator('button[title="Ativar"]').first();
        await expect(activateButton).toBeVisible({ timeout: 15000 });
        await activateButton.click();
        await expect(page.getByText("Cliente ativado")).toBeVisible({ timeout: 30000 });
        console.log("✅ Client reactivated");
    });

    test("should delete a client with confirmation", async ({ page }) => {
        const timestamp = Date.now();
        const email = `crud-delete-${timestamp}@test.com`;
        const password = "CrudDelete123!";
        const clientName = `Delete Client ${timestamp}`;

        await createTestUserViaPage(page, email, password, "Delete Tester");
        await loginViaUI(page, email, password);

        const clientsPage = new ClientsPage(page);
        await clientsPage.goto();

        // Create client
        await clientsPage.clickAddClient();
        await page.getByPlaceholder("Ex.: José da Silva").fill(clientName);
        await page.getByPlaceholder("email@exemplo.com").fill(`delete-${timestamp}@test.com`);
        await page.getByPlaceholder("(00) 00000-0000").fill("11777776666");
        await page.getByPlaceholder("Senha para o cliente").fill("DeletePass123!");
        await page.getByRole("button", { name: "Cadastrar Cliente" }).click();
        await clientsPage.expectClientCreated();

        // Wait for network and reload
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => { });
        await page.reload();
        await page.waitForLoadState("domcontentloaded");

        // Handle confirm dialog
        page.on('dialog', async dialog => {
            await dialog.accept();
        });

        // Delete
        const deleteButton = page.locator('button[title="Excluir"]').first();
        await expect(deleteButton).toBeVisible({ timeout: 15000 });
        await deleteButton.click();

        await expect(page.getByText("Cliente excluído")).toBeVisible({ timeout: 30000 });
        console.log("✅ Client deleted");
    });
});
