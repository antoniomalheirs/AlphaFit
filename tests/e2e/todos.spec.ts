import { test } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";
import { TodosPage } from "./pages";

/**
 * Todos Management - Using Page Objects
 * 
 * Route: /app (todos section)
 */

test.describe("Todos Management", () => {
    test("should create, complete, and delete a todo item", async ({ page }) => {
        test.setTimeout(120000); // Increase timeout for slow CI/CD registration
        const timestamp = Date.now();
        const email = `todo-user-${timestamp}@test.com`;
        const password = "Password123!";

        // 1. Register and Login
        await createTestUserViaPage(page, email, password, "Todo User");
        // Wait for network to settle before login
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => { });
        await loginViaUI(page, email, password);

        const todosPage = new TodosPage(page);
        const todoTitle = `My Task ${timestamp}`;

        // 2. Add Todo
        await todosPage.addTodo(todoTitle);
        await todosPage.expectTodoCreated();
        await todosPage.expectTodoInList(todoTitle);

        // 3. Toggle Complete
        const responsePromise = page.waitForResponse(
            resp => resp.url().includes('/api/todos/') && resp.request().method() === 'PATCH',
            { timeout: 30000 }
        );

        await todosPage.toggleTodoComplete(todoTitle);

        const response = await responsePromise;
        console.log(`PATCH Response status: ${response.status()}`);
        if (!response.ok()) {
            console.log(`PATCH Response body: ${await response.text()}`);
        }

        // Wait for UI update using expect instead of fixed timeout
        await todosPage.expectTodoCompleted();
        await todosPage.expectTodoStrikethrough(todoTitle);

        // 4. Delete Todo
        await todosPage.deleteTodo(todoTitle);
        await todosPage.expectTodoDeleted();
        // Wait for network instead of fixed timeout
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => { });
        await todosPage.expectTodoNotInList(todoTitle);
    });
});
