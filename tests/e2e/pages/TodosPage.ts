/**
 * Todos Page Object (Dashboard todos section)
 * 
 * Route: /app (todos section)
 */
import { expect } from "@playwright/test";
import { BasePage } from "./BasePage";

export class TodosPage extends BasePage {
    // Selectors
    private readonly todoInput = () =>
        this.page.locator('input[placeholder="Adicionar um lembrete rápido…"]:visible').first();
    private readonly addButton = () => this.page.getByRole("button", { name: /Adicionar|Adicionando/i });

    async goto() {
        await this.page.goto("/app");
        await this.waitForLoad();
    }

    /**
     * Add a new todo
     */
    async addTodo(title: string) {
        await this.todoInput().fill(title);
        await this.addButton().click();
    }

    /**
     * Expect todo created success toast
     */
    async expectTodoCreated() {
        await expect(this.page.getByText("Lembrete criado com sucesso.")).toBeVisible({ timeout: 30000 });
    }

    /**
     * Expect todo in list
     */
    async expectTodoInList(title: string) {
        await expect(this.page.getByText(title)).toBeVisible({ timeout: 30000 });
    }

    /**
     * Get todo item locator
     */
    private getTodoItem(title: string) {
        return this.page.locator("li").filter({ hasText: title });
    }

    /**
     * Toggle todo complete
     */
    /**
     * Toggle todo complete
     */
    async toggleTodoComplete(title: string) {
        const todoItem = this.getTodoItem(title);
        // The TodoClient uses a button behaving as a checkbox, not an actual input[type="checkbox"]
        const checkboxButton = todoItem.getByRole("button", { name: /Marcar como/i });
        await expect(checkboxButton).toBeVisible({ timeout: 10000 });
        await checkboxButton.click({ force: true });
    }

    /**
     * Expect todo completed toast
     */
    async expectTodoCompleted() {
        await expect(
            this.page.getByText(/Lembrete concluído\.|Lembrete marcado como pendente/)
        ).toBeVisible({ timeout: 15000 });
    }

    /**
     * Expect todo has line-through style
     */
    async expectTodoStrikethrough(title: string) {
        const todoItem = this.getTodoItem(title);
        const todoText = todoItem.locator('p');
        await expect(todoText).toHaveClass(/line-through/);
    }

    /**
     * Delete todo
     */
    async deleteTodo(title: string) {
        const todoItem = this.getTodoItem(title);
        // Match the exact aria-label "Excluir lembrete"
        const deleteButton = todoItem.getByRole("button", { name: /Excluir lembrete/i });
        await deleteButton.click();
    }

    /**
     * Expect todo deleted success
     */
    async expectTodoDeleted() {
        await expect(this.page.getByText("Lembrete removido com sucesso.")).toBeVisible({ timeout: 30000 });
    }

    /**
     * Expect todo not in list
     */
    async expectTodoNotInList(title: string) {
        await expect(this.page.getByText(title)).not.toBeVisible({ timeout: 30000 });
    }
}
