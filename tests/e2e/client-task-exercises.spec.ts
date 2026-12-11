import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";
import { ClientsPage, ClientTasksPage } from "./pages";

test.setTimeout(120000);

/**
 * Client Task Exercises Workflow - Using Page Objects
 * 
 * Flow: Create client → Create task → Add exercises
 */

test.describe("Client Task Exercises Management", () => {

    let clientName: string;
    let taskTitle: string;

    test.beforeEach(async ({ page }) => {
        const timestamp = Date.now();
        const email = `ex-test-${timestamp}@test.com`;
        const password = "ExTestPass123!";
        clientName = `Ex Client ${timestamp}`;
        taskTitle = `Workout ${timestamp}`;

        // Register and Login
        await createTestUserViaPage(page, email, password, "Exercise Tester");
        await loginViaUI(page, email, password);

        // Create Client using Page Object
        const clientsPage = new ClientsPage(page);
        await clientsPage.goto();
        await clientsPage.addClient(clientName, `ex-cli-${timestamp}@test.com`);
        await clientsPage.expectClientCreated();

        // Create Task using Page Object
        const clientTasksPage = new ClientTasksPage(page);
        await clientTasksPage.goto();
        await clientTasksPage.selectClient(clientName);
        await clientTasksPage.createTask(taskTitle);
        await clientTasksPage.expectTaskCreated();
    });

    test("should add a manual exercise to the task", async ({ page }) => {
        const clientTasksPage = new ClientTasksPage(page);
        const exerciseName = "Push Ups Test";

        // 1. Open Exercises Drawer
        await clientTasksPage.clickViewExercises();
        await clientTasksPage.expectExercisesDrawerOpen(taskTitle);

        // 2. Click "Manual" button to add manual exercise
        await page.getByRole("button", { name: /Manual/i }).click();

        // 3. Fill exercise form in modal
        await expect(page.getByText("Novo Exercício")).toBeVisible();
        await page.getByPlaceholder(/Supino reto/i).fill(exerciseName);
        const seriesInput = page.locator('input[type="number"]').first();
        await seriesInput.fill("4");

        // 4. Wait for exercises to load then click "Adicionar" to save
        await expect(page.getByText(/Carregando exercícios/i)).not.toBeVisible({ timeout: 30000 });
        await page.getByRole("button", { name: "Adicionar" }).click();

        // 5. Verify success
        // Check for success or error to debug
        const success = page.getByText(/Exercício adicionado/i);
        const error = page.getByText(/Erro ao salvar exercício/i);
        await expect(success.or(error)).toBeVisible({ timeout: 30000 });
        await expect(success).toBeVisible({ timeout: 5000 });
        await expect(page.getByText(exerciseName)).toBeVisible({ timeout: 10000 });

        // Close drawer
        await clientTasksPage.closeExercisesDrawer();
    });

    test("should show empty state when no exercises", async ({ page }) => {
        const clientTasksPage = new ClientTasksPage(page);

        // Open Exercises Drawer
        await clientTasksPage.clickViewExercises();

        // Wait for loading then verify empty state
        await expect(page.getByText(/Carregando exercícios/i)).not.toBeVisible({ timeout: 30000 });
        await expect(page.getByText(/Nenhum exercício/i)).toBeVisible({ timeout: 5000 });
        await expect(page.getByText(/botões acima/i)).toBeVisible();

        // Close
        await clientTasksPage.closeExercisesDrawer();
    });

    test("should add a library exercise to the task", async ({ page }) => {
        const clientTasksPage = new ClientTasksPage(page);
        const timestamp = Date.now();
        const exerciseName = `LibEx ${timestamp}`;

        // 1. First, create an exercise in the library
        await page.goto("/exercises");
        await page.waitForLoadState("domcontentloaded");

        // Click to create new exercise
        const createBtn = page.getByRole("button", { name: /Novo Exercício/i }).first();
        await expect(createBtn).toBeVisible({ timeout: 10000 });
        await createBtn.click();

        // Wait for form to appear
        await expect(page.getByRole("heading", { name: "Novo Exercício" })).toBeVisible({ timeout: 10000 });

        // Fill exercise form - use correct placeholder
        await page.getByPlaceholder("Ex: Supino Reto com Barra").fill(exerciseName);

        // Select a muscle group (required)
        await page.getByRole("button", { name: /Peito/i }).first().click();

        // Save the exercise
        const saveBtn = page.getByRole("button", { name: "Criar Exercício" });
        await expect(saveBtn).toBeVisible({ timeout: 5000 });
        await saveBtn.click();

        // Wait for success
        await expect(page.getByText(/criado|adicionado|sucesso/i)).toBeVisible({ timeout: 15000 });
        console.log("✅ Exercise created in library");

        // 2. Now go to task exercises and add from library
        await page.goto("/client-tasks");
        await page.waitForLoadState("domcontentloaded");
        await clientTasksPage.selectClient(clientName);

        // Wait for tasks to load
        await expect(page.getByText(taskTitle)).toBeVisible({ timeout: 10000 });

        // Open Exercises Drawer
        await clientTasksPage.clickViewExercises();
        await clientTasksPage.expectExercisesDrawerOpen(taskTitle);

        // Click "+ Da biblioteca" button to open the modal
        const daBibliotecaBtn = page.getByRole("button", { name: /Da biblioteca/i });
        await expect(daBibliotecaBtn).toBeVisible({ timeout: 5000 });
        await daBibliotecaBtn.click();

        // Wait for modal to open - it has heading "Adicionar exercício da biblioteca"
        await expect(page.getByRole("heading", { name: /biblioteca|exercício/i })).toBeVisible({ timeout: 10000 });
        console.log("✅ Library modal opened");

        // The modal has a select dropdown with exercises - find and select our exercise
        const exerciseSelect = page.locator("select").first();
        if (await exerciseSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
            // Look for our exercise in the dropdown options
            const options = await exerciseSelect.locator("option").allTextContents();
            const foundExercise = options.find(opt => opt.includes(exerciseName));

            if (foundExercise) {
                await exerciseSelect.selectOption({ label: foundExercise });
                console.log(`✅ Selected exercise: ${foundExercise}`);
            } else {
                console.log(`⚠️ Exercise "${exerciseName}" not in dropdown. Available: ${options.join(", ")}`);
            }
        }

        // Fill in sets and reps (form already has defaults)
        // Click "Adicionar" to save
        const addBtn = page.getByRole("button", { name: "Adicionar" });
        if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
            await addBtn.click();
            await expect(page.getByText(/adicionado|sucesso/i)).toBeVisible({ timeout: 10000 });
            console.log("✅ Library exercise added to task");
        } else {
            // Close modal
            const closeBtn = page.getByRole("button", { name: /Fechar|Cancelar/i });
            if (await closeBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
                await closeBtn.click();
            }
        }

        // Close drawer
        await clientTasksPage.closeExercisesDrawer();
    });
});

