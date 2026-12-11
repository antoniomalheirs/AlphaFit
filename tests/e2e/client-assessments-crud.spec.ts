import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";

test.setTimeout(120000);

/**
 * Client Assessments CRUD - Real Flow Tests (New Layout)
 * 
 * Architecture:
 * - Page: /client-assessments (AssessmentsNew -> AssessmentsTabsController)
 * - Tabs: "Clientes", "Avaliações de [User]", "Nova Avaliação"
 * - Components: ClientSelectorForAssessments, AssessmentHistoryGrid, AssessmentFormPanel
 */

test.describe("Client Assessments CRUD", () => {

    let userEmail: string;
    let userPassword: string;
    let clientName: string;

    test.beforeEach(async ({ page }) => {
        const timestamp = Date.now();
        userEmail = `assess-${timestamp}@test.com`;
        userPassword = "Assess123!";
        clientName = `Cliente Assess ${timestamp}`;

        // 1. Register and Login
        await createTestUserViaPage(page, userEmail, userPassword, "Assessment Tester");
        await loginViaUI(page, userEmail, userPassword);

        // Wait for login redirect to complete before navigating elsewhere
        await page.waitForURL(/\/app/, { timeout: 10000 }).catch(() => { });

        // 2. Create a client first (in standard /clients page)
        await page.goto("/clients", { waitUntil: "domcontentloaded" });
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => { });

        await page.getByRole("button", { name: "Novo Cliente" }).first().click();
        await page.getByPlaceholder("Ex.: José da Silva").first().fill(clientName);
        await page.getByPlaceholder("email@exemplo.com").first().fill(`info-${timestamp}@client.com`);
        await page.getByRole("button", { name: "Cadastrar Cliente" }).click();
        await expect(page.getByText("Cliente cadastrado com sucesso")).toBeVisible({ timeout: 30000 });

        // 3. Navigate to Client Assessments Page
        await page.goto("/client-assessments");
        await page.waitForLoadState("domcontentloaded");

        // Wait for header to confirm page load
        await expect(page.getByRole("heading", { name: "Avaliações dos clientes" })).toBeVisible({ timeout: 15000 });
    });

    test("should create an assessment", async ({ page }) => {
        // SELECT CLIENT
        const clientButton = page.getByRole("button").filter({ hasText: clientName }).first();
        await expect(clientButton).toBeVisible();
        await clientButton.click();

        // Verify Empty State
        await expect(page.getByRole("button", { name: "+ Nova Avaliação" }).first()).toBeVisible({ timeout: 10000 });
        await expect(page.getByText("Nenhuma avaliação registrada ainda")).toBeVisible();

        // CREATE ASSESSMENT
        await page.getByRole("button", { name: "Nova Avaliação" }).first().click();
        await expect(page.getByRole("heading", { name: "Nova Avaliação" })).toBeVisible();

        // Fill Required Fields
        await page.getByPlaceholder("75,5").fill("80");
        await page.getByPlaceholder("175").fill("180");
        await page.getByPlaceholder("15,5").fill("20"); // Fat %

        // Submit
        await page.getByRole("button", { name: "Registrar Avaliação" }).click();

        // Verify Success
        await expect(page.getByText("Avaliação registrada com sucesso")).toBeVisible();
        await expect(page.getByText(/80[,.]0 kg/).first()).toBeVisible();

        console.log("✅ Assessment created");
    });

    test("should edit an existing assessment", async ({ page }) => {
        // SELECT CLIENT
        const clientButton = page.getByRole("button").filter({ hasText: clientName }).first();
        await clientButton.click();

        // CREATE ASSESSMENT first
        await page.getByRole("button", { name: "Nova Avaliação" }).first().click();
        await page.getByPlaceholder("75,5").fill("80");
        await page.getByPlaceholder("175").fill("180");
        await page.getByRole("button", { name: "Registrar Avaliação" }).click();
        await expect(page.getByText("Avaliação registrada com sucesso")).toBeVisible();

        // Wait for list to appear
        await expect(page.getByText(/80[,.]0 kg/).first()).toBeVisible();

        // Click Edit button on the card
        const editButton = page.getByRole("button", { name: "Editar" }).first();
        await expect(editButton).toBeVisible({ timeout: 5000 });
        await editButton.click();

        // Verify drawer opens
        await expect(page.getByRole("heading", { name: "Editar Avaliação" })).toBeVisible({ timeout: 10000 });

        // Update weight using the textbox in the drawer (find by associated label)
        // The drawer shows "Peso (kg) *" label with a textbox
        const weightTextbox = page.locator('text=Peso (kg)').locator('..').getByRole('textbox');
        await expect(weightTextbox).toBeVisible({ timeout: 5000 });
        await weightTextbox.clear();
        await weightTextbox.fill("85");

        // Save changes
        const saveButton = page.getByRole("button", { name: "Salvar" });
        await expect(saveButton).toBeVisible({ timeout: 5000 });
        await saveButton.click();

        // Wait for drawer to close or success message
        await page.waitForTimeout(1000);
        const drawerClosed = await page.getByRole("heading", { name: "Editar Avaliação" }).isVisible().catch(() => false) === false;
        const successShown = await page.getByText(/atualizada|salvo|sucesso/i).isVisible().catch(() => false);

        expect(drawerClosed || successShown).toBeTruthy();
        console.log("✅ Assessment edited");
    });

    test("should delete an assessment", async ({ page }) => {
        // SELECT CLIENT
        const clientButton = page.getByRole("button").filter({ hasText: clientName }).first();
        await clientButton.click();

        // CREATE ASSESSMENT first
        await page.getByRole("button", { name: "Nova Avaliação" }).first().click();
        await page.getByPlaceholder("75,5").fill("90");
        await page.getByPlaceholder("175").fill("175");
        await page.getByRole("button", { name: "Registrar Avaliação" }).click();
        await expect(page.getByText("Avaliação registrada com sucesso")).toBeVisible();

        // Wait for list to appear
        await expect(page.getByText(/90[,.]0 kg/).first()).toBeVisible();

        // Set up handler for native confirm() dialog BEFORE clicking delete
        page.on('dialog', async dialog => {
            console.log(`Dialog: ${dialog.type()} - ${dialog.message()}`);
            await dialog.accept();
        });

        // Find the Editar button first, then get the sibling button (delete icon)
        const editarButton = page.getByRole("button", { name: "Editar" }).first();
        await expect(editarButton).toBeVisible({ timeout: 5000 });

        // Get the parent container of Editar, then find the button without text (delete icon)
        const actionsContainer = editarButton.locator('..');
        const deleteButton = actionsContainer.locator('button').last();
        await deleteButton.click();

        // Wait for deletion to complete and success message
        await expect(page.getByText("Avaliação excluída")).toBeVisible({ timeout: 15000 });

        // Verify the assessment is now gone
        await page.waitForTimeout(500);
        await expect(page.getByText(/90[,.]0 kg/).first()).not.toBeVisible({ timeout: 5000 });

        console.log("✅ Assessment deleted");
    });
});

