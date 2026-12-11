/**
 * Client Tasks Page Object
 * 
 * Route: /client-tasks
 */
import { expect } from "@playwright/test";
import { BasePage } from "./BasePage";

export class ClientTasksPage extends BasePage {
    // Selectors
    private readonly newTaskButton = () => this.page.getByRole("button", { name: "Nova", exact: true }).first();
    private readonly newTaskTab = () => this.page.getByRole("button", { name: "Nova", exact: true }).first();
    private readonly titleInput = () => this.page.getByPlaceholder("Ex.: Treino Peito/Tríceps");
    private readonly createTaskButton = () => this.page.getByRole("button", { name: "Criar Tarefa" });

    async goto() {
        await this.page.goto("/client-tasks", { waitUntil: "domcontentloaded" });
        await this.waitForLoad();
        await this.page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => { });
    }

    /**
     * Expect page header visible
     */
    async expectPageLoaded() {
        await expect(this.page.getByRole("heading", { name: "Tarefas dos clientes" })).toBeVisible();
    }

    /**
     * Select a client from the grid
     */
    async selectClient(clientName: string) {
        const clientButton = this.page.getByRole("button").filter({ hasText: clientName }).first();
        await expect(clientButton).toBeVisible({ timeout: 30000 });
        await clientButton.click();
        // Wait for task grid to load
        await expect(this.newTaskButton()).toBeVisible({ timeout: 10000 });
        if ((this.page.viewportSize()?.width ?? 1280) < 1024) {
            await expect(this.page.getByRole("button", { name: /Filtros/ })).toBeVisible({ timeout: 30000 });
        }
    }

    /**
     * Click new task tab
     */
    async clickNewTaskTab() {
        await this.newTaskTab().click();
    }

    /**
     * Fill task form
     */
    async fillTaskForm(title: string, trainingType?: string, days?: string[]) {
        await expect(this.page.getByRole("heading", { name: "Detalhes da tarefa" })).toBeVisible();

        // Title
        await this.titleInput().fill(title);

        // Training Type (optional)
        if (trainingType) {
            await this.page.getByRole("button").filter({ hasText: trainingType }).first().click();
        }

        // Days of week (optional)
        if (days) {
            for (const day of days) {
                await this.page.getByRole("button").filter({ hasText: day }).click();
            }
        }
    }

    /**
     * Submit task form
     */
    async submitTaskForm() {
        await this.createTaskButton().click();
    }

    /**
     * Create a new task (complete flow)
     */
    async createTask(title: string, trainingType?: string, days?: string[]) {
        await this.clickNewTaskTab();
        await this.fillTaskForm(title, trainingType, days);
        await this.submitTaskForm();
    }

    /**
     * Expect task created success
     */
    async expectTaskCreated() {
        await expect(this.page.getByText("Tarefa criada com sucesso")).toBeVisible({ timeout: 30000 });
    }

    /**
     * Expect task in list
     */
    async expectTaskInList(title: string) {
        await expect(this.page.getByText(title).first()).toBeVisible();
    }

    /**
     * Click "Ver Exercícios" on a task
     */
    async clickViewExercises() {
        const exercisesButton = this.page.getByRole("button", { name: "Ver Exercícios" }).first();
        await expect(exercisesButton).toBeVisible();
        await exercisesButton.click();
    }

    /**
     * Expect exercises drawer open
     */
    async expectExercisesDrawerOpen(taskTitle: string) {
        await expect(this.page.locator("h2", { hasText: taskTitle })).toBeVisible();
    }

    /**
     * Close exercises drawer
     */
    async closeExercisesDrawer() {
        await this.page.keyboard.press("Escape");
    }
}
