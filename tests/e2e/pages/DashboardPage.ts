/**
 * Dashboard Page Object
 * 
 * Route: /app
 */
import { expect } from "@playwright/test";
import { BasePage } from "./BasePage";

export class DashboardPage extends BasePage {
    async goto() {
        await this.page.goto("/app");
        await this.waitForLoad();
    }

    /**
     * Expect dashboard header (greeting)
     */
    async expectDashboardLoaded() {
        await expect(
            this.page.getByText(/Painel do Treinador|Bom dia|Boa tarde|Boa noite/i).first()
        ).toBeVisible({ timeout: 15000 });
    }

    /**
     * Expect stats section visible
     */
    async expectStatsVisible() {
        await expect(
            this.page.getByText(/Alunos|Pendentes|Concluídos/i).first()
        ).toBeVisible();
    }

    /**
     * Navigate to clients from dashboard
     */
    async goToClients() {
        const clientsLink = this.page.getByRole("link", { name: /Alunos|Cadastrar/i }).first();
        await clientsLink.click();
        await this.expectUrl(/\/clients/);
    }

    /**
     * Navigate to exercises from dashboard
     */
    async goToExercises() {
        const exercisesLink = this.page.getByRole("link", { name: /Exercício|Biblioteca/i }).first();
        await exercisesLink.click();
        await this.expectUrl(/\/exercises/);
    }

    /**
     * Navigate to client tasks
     */
    async goToClientTasks() {
        const tasksLink = this.page.getByRole("link", { name: /Tarefa|Treino/i }).first();
        await tasksLink.click();
        await this.expectUrl(/\/client-tasks/);
    }

    /**
     * Expect user name visible in page
     */
    async expectUserName(name: string) {
        const isVisible = await this.page.getByText(name).first().isVisible({ timeout: 10000 }).catch(() => false);
        expect(isVisible).toBeTruthy();
    }
}
