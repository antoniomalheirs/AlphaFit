import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";
import { ClientTasksPage } from "./pages";

test.setTimeout(120000);

/**
 * Client Tasks CRUD - Using Page Objects
 * 
 * Route: /client-tasks
 */

test.describe("Client Tasks Full CRUD", () => {

    let userEmail: string;
    let userPassword: string;
    let clientName: string;

    test.beforeEach(async ({ page }) => {
        const timestamp = Date.now();
        userEmail = `tasks-${timestamp}@test.com`;
        userPassword = "Tasks123!";
        clientName = `Cliente Task ${timestamp}`;

        // 1. Register and Login
        await createTestUserViaPage(page, userEmail, userPassword, "Task Tester");
        await loginViaUI(page, userEmail, userPassword);

        // 2. Seed a synthetic client through the API so this journey isolates task UX.
        const clientResponse = await page.request.post("/api/clients", {
            headers: { Origin: new URL(page.url()).origin },
            data: {
                name: clientName,
                email: `task-${timestamp}@client.com`,
                phone: "11999999999",
            },
        });
        expect(clientResponse.ok(), await clientResponse.text()).toBeTruthy();

        // 3. Navigate to Client Tasks Page
        const clientTasksPage = new ClientTasksPage(page);
        await clientTasksPage.goto();
        await clientTasksPage.expectPageLoaded();
    });

    test("should create a new task flow", async ({ page }) => {
        const clientTasksPage = new ClientTasksPage(page);

        // 1. Select Client
        await clientTasksPage.selectClient(clientName);

        if ((page.viewportSize()?.width ?? 1280) < 1024) {
            const filters = page.getByRole("button", { name: /Filtros/ });
            await expect(filters).toHaveAttribute("aria-expanded", "false");
            await expect(page.locator("#client-task-filters")).not.toBeVisible();
            for (const width of [320, 360, 390, 768, 1024, 1440]) {
                await page.setViewportSize({ width, height: 844 });
                const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
                expect(scrollWidth, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(width);
            }
            await page.setViewportSize({ width: 390, height: 844 });
            await page.screenshot({ path: "test-results/compact-task-list-mobile.png", fullPage: true });
            await filters.click();
            await expect(filters).toHaveAttribute("aria-expanded", "true");
            await expect(page.getByRole("group", { name: "Tipo de treino" })).toBeVisible();
        }

        // 2. Create Task
        await clientTasksPage.createTask("Treino A - Peito", "Peito", ["Segunda-feira", "Quarta-feira"]);

        // 3. Verify Success
        await clientTasksPage.expectTaskCreated();
        await clientTasksPage.expectTaskInList("Treino A - Peito");
    });

    test("should open exercises drawer", async ({ page }) => {
        const clientTasksPage = new ClientTasksPage(page);

        // Setup: Create task first
        await clientTasksPage.selectClient(clientName);
        await clientTasksPage.createTask("Treino para Gaveta", "Geral");
        await clientTasksPage.expectTaskCreated();

        // 1. Click "Ver Exercícios"
        await clientTasksPage.clickViewExercises();

        // 2. Verify Drawer Opens
        await clientTasksPage.expectExercisesDrawerOpen("Treino para Gaveta");

        // 3. Close drawer
        await clientTasksPage.closeExercisesDrawer();
    });

    test("should delete a task with two-click confirmation", async ({ page }) => {
        const clientTasksPage = new ClientTasksPage(page);
        const taskToDelete = "Tarefa para Deletar";

        // Setup: Create task first
        await clientTasksPage.selectClient(clientName);
        await clientTasksPage.createTask(taskToDelete, "Geral");
        await clientTasksPage.expectTaskCreated();

        // Verify task is visible
        await page.waitForTimeout(1000); // Wait for UI to update
        await expect(page.getByText(taskToDelete).first()).toBeVisible({ timeout: 10000 });

        // 1. First click on delete button (trash icon) - should show confirmation state
        const deleteButton = page.locator('button[title*="Excluir tarefa"]').first();
        await expect(deleteButton).toBeVisible({ timeout: 5000 });
        await deleteButton.click();

        // 2. Button should change to confirmation state (title changes to "Clique novamente...")
        await page.waitForTimeout(300);
        const confirmButton = page.locator('button[title*="Clique novamente"]').first();
        await expect(confirmButton).toBeVisible({ timeout: 3000 });

        // 3. Second click to confirm
        await confirmButton.click();

        // 4. Verify success message
        await expect(page.getByText(/Tarefa excluída com sucesso/i)).toBeVisible({ timeout: 10000 });

        // 5. Task should no longer be visible
        await page.waitForTimeout(500);
        await expect(page.getByRole("heading", { name: taskToDelete })).not.toBeVisible({ timeout: 5000 });

        console.log("✅ Task deleted successfully");
    });

    test("should filter tasks by training type", async ({ page }) => {
        const clientTasksPage = new ClientTasksPage(page);

        // Setup: Create tasks
        await clientTasksPage.selectClient(clientName);
        await clientTasksPage.createTask("Treino de Peito", "Peito");
        await clientTasksPage.expectTaskCreated();

        // Go to tasks tab to see filters
        const tasksTab = page.getByRole("button", { name: /Tarefas/i }).first();
        if (await tasksTab.isVisible({ timeout: 3000 }).catch(() => false)) {
            await tasksTab.click();
            await page.waitForTimeout(300);
        }

        // Click on "Peito" filter button
        const peitoFilter = page.locator('button').filter({ hasText: /Peito/i }).first();
        if (await peitoFilter.isVisible({ timeout: 3000 }).catch(() => false)) {
            await peitoFilter.click();
            await page.waitForTimeout(300);
            console.log("✅ Training type filter applied");
        }

        // Task should still be visible with the filter
        await expect(page.getByText("Treino de Peito").first()).toBeVisible();
    });
});

