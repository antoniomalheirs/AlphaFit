/**
 * Exercises Library Page Object
 * 
 * Route: /exercises
 */
import { expect } from "@playwright/test";
import { BasePage } from "./BasePage";

export class ExercisesPage extends BasePage {
    // Selectors
    private readonly addExerciseButton = () => this.page.getByRole("button", { name: /novo exercício/i }).first();
    private readonly searchInput = () => this.page.getByPlaceholder(/buscar|pesquisar|search/i).first();
    private readonly nameInput = () => this.page.locator("input[type='text']").first();
    private readonly saveButton = () => this.page.getByRole("button", { name: /salvar|criar|enviar/i }).first();

    async goto() {
        await this.page.goto("/exercises");
        await this.waitForLoad();
    }

    /**
     * Expect page loaded
     */
    async expectPageLoaded() {
        await expect(this.page.getByText(/exercício|biblioteca/i).first()).toBeVisible({ timeout: 15000 });
        await expect(this.addExerciseButton()).toBeVisible({ timeout: 10000 });
    }

    /**
     * Expect search input visible
     */
    async expectSearchVisible() {
        await expect(this.searchInput()).toBeVisible({ timeout: 10000 });
    }

    /**
     * Search for exercises
     */
    async search(query: string) {
        await this.searchInput().fill(query);
    }

    /**
     * Click add exercise button
     */
    async clickAddExercise() {
        await this.addExerciseButton().click();
        // Scroll to form at bottom
        await this.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    }

    /**
     * Fill exercise form (basic - name only)
     */
    async fillExerciseForm(name: string) {
        await expect(this.nameInput()).toBeVisible({ timeout: 10000 });
        await this.nameInput().fill(name);
    }

    /**
     * Submit exercise form
     */
    async submitExerciseForm() {
        await this.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await expect(this.saveButton()).toBeVisible({ timeout: 10000 });
        await this.saveButton().click();
    }

    /**
     * Create a new exercise (complete flow)
     */
    async createExercise(name: string) {
        await this.clickAddExercise();
        await this.fillExerciseForm(name);
        await this.submitExerciseForm();
    }

    /**
     * Expect no error visible
     */
    async expectNoError() {
        const hasError = await this.page.getByText(/erro|falha|inválido/i).first().isVisible().catch(() => false);
        expect(hasError).toBeFalsy();
    }

    /**
     * Expect exercise in list
     */
    async expectExerciseInList(name: string) {
        await expect(this.page.getByText(name).first()).toBeVisible({ timeout: 10000 });
    }

    /**
     * Click muscle group filter
     */
    async filterByMuscle(muscle: string) {
        await this.page.getByRole("button").filter({ hasText: muscle }).first().click();
    }
}
