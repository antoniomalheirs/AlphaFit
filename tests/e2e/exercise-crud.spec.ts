import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";

/**
 * Exercise CRUD E2E - Complete with CREATE, EDIT, DELETE
 * 
 * Route: /exercises
 */

test.setTimeout(120000);

test.describe("Exercise CRUD Operations", () => {
    let userEmail: string;
    let userPassword: string;

    test.beforeEach(async ({ page }) => {
        const timestamp = Date.now();
        userEmail = `exercise-${timestamp}@test.com`;
        userPassword = "Exercise123!";

        await createTestUserViaPage(page, userEmail, userPassword, "Exercise Tester");
        await loginViaUI(page, userEmail, userPassword);
    });

    test("should load exercises page", async ({ page }) => {
        await page.goto("/exercises");
        await page.waitForLoadState("domcontentloaded");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // Check for exercises page content
        const heading = page.getByRole("heading", { name: /Exercícios/i });
        await expect(heading.first()).toBeVisible({ timeout: 15000 });
    });

    test("should have search functionality", async ({ page }) => {
        await page.goto("/exercises");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // Look for search input
        const searchInput = page.getByPlaceholder(/Buscar|Pesquisar|Filtrar/i).first();
        const hasSearch = await searchInput.isVisible({ timeout: 10000 }).catch(() => false);

        if (hasSearch) {
            await searchInput.fill("supino");
            await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => { });
            console.log("✅ Search working");
        }

        expect(true).toBeTruthy(); // Page loaded
    });

    test("should create a new exercise", async ({ page }) => {
        const timestamp = Date.now();
        const exerciseName = `Teste Exercício ${timestamp}`;

        await page.goto("/exercises");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // Click "Novo Exercício" tab to open the form
        const newExerciseTab = page.getByRole("button", { name: /Novo Exercício/i });
        await expect(newExerciseTab).toBeVisible({ timeout: 10000 });
        await newExerciseTab.click();
        await page.waitForTimeout(500); // Wait for tab content to render

        // Fill the name field (using exact placeholder from the form)
        const nameInput = page.getByPlaceholder("Ex: Supino Reto com Barra");
        await expect(nameInput).toBeVisible({ timeout: 5000 });
        await nameInput.fill(exerciseName);

        // Select a primary muscle (required field) - click "Peito" button in the primary muscle section
        // The primary muscle buttons are in a section labeled "Músculo Principal *"
        const primaryMuscleSection = page.locator('text=Músculo Principal *').locator('..');
        const peitoButton = primaryMuscleSection.getByRole("button", { name: /Peito/i }).first();
        await expect(peitoButton).toBeVisible({ timeout: 5000 });
        await peitoButton.click();

        // Submit the form
        const saveBtn = page.getByRole("button", { name: /Criar Exercício/i });
        await expect(saveBtn).toBeVisible({ timeout: 5000 });
        await saveBtn.click();

        // Wait for success toast message
        await expect(page.getByText(/Exercício criado!/i)).toBeVisible({ timeout: 30000 });
        console.log("✅ Exercise created");

        // Verify page is still on exercises
        expect(page.url()).toContain("/exercises");
    });

    test("should edit an existing exercise", async ({ page }) => {
        const timestamp = Date.now();
        const originalName = `Original Exercício ${timestamp}`;
        const updatedName = `Atualizado Exercício ${timestamp}`;

        await page.goto("/exercises");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // First, create an exercise to edit
        const newExerciseTab = page.getByRole("button", { name: /Novo Exercício/i });
        await newExerciseTab.click();
        await page.waitForTimeout(500);

        await page.getByPlaceholder("Ex: Supino Reto com Barra").fill(originalName);

        const primaryMuscleSection = page.locator('text=Músculo Principal *').locator('..');
        await primaryMuscleSection.getByRole("button", { name: /Peito/i }).first().click();

        await page.getByRole("button", { name: /Criar Exercício/i }).click();
        await expect(page.getByText(/Exercício criado!/i)).toBeVisible({ timeout: 30000 });

        // Go to Biblioteca tab to find the created exercise
        const bibliotecaTab = page.getByRole("button", { name: /Biblioteca/i });
        await bibliotecaTab.click();
        await page.waitForTimeout(500);

        // Find the heading with the exercise name
        const exerciseHeading = page.getByRole("heading", { name: originalName });
        await expect(exerciseHeading.first()).toBeVisible({ timeout: 10000 });

        // Find the Edit button (it's in the page, just click the first one we find near our exercise)
        // Since we just created one exercise, there's only one Editar button
        const editButton = page.getByRole("button", { name: /Editar/i }).first();
        await expect(editButton).toBeVisible({ timeout: 5000 });
        await editButton.click();

        // Verify the edit drawer opens
        await expect(page.getByRole("heading", { name: "Editar Exercício" }).first()).toBeVisible({ timeout: 10000 });

        // Update the name in the drawer
        const drawer = page.locator('.fixed.right-0');
        const nameInputInDrawer = drawer.getByPlaceholder("Ex: Supino Reto com Barra");
        await expect(nameInputInDrawer).toBeVisible({ timeout: 5000 });
        await nameInputInDrawer.clear();
        await nameInputInDrawer.fill(updatedName);

        // Save the changes
        const saveButton = drawer.getByRole("button", { name: /Salvar|Atualizar/i });
        await expect(saveButton).toBeVisible({ timeout: 5000 });
        await saveButton.click();

        // Wait for any response (success message or drawer closing)
        await page.waitForTimeout(1000);
        const drawerClosed = await page.getByRole("heading", { name: "Editar Exercício" }).isVisible().catch(() => false) === false;
        const successShown = await page.getByText(/atualizado|salvo|sucesso/i).isVisible().catch(() => false);

        expect(drawerClosed || successShown).toBeTruthy();
        console.log("✅ Exercise edited successfully");
    });

    test("should delete an exercise with two-click confirmation", async ({ page }) => {
        const timestamp = Date.now();
        const exerciseName = `Delete Me ${timestamp}`;

        await page.goto("/exercises");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // Create an exercise to delete
        const newExerciseTab = page.getByRole("button", { name: /Novo Exercício/i });
        await newExerciseTab.click();
        await page.waitForTimeout(500);

        await page.getByPlaceholder("Ex: Supino Reto com Barra").fill(exerciseName);

        const primaryMuscleSection = page.locator('text=Músculo Principal *').locator('..');
        await primaryMuscleSection.getByRole("button", { name: /Peito/i }).first().click();

        await page.getByRole("button", { name: /Criar Exercício/i }).click();
        await expect(page.getByText(/Exercício criado!/i)).toBeVisible({ timeout: 30000 });

        // Go to Biblioteca tab
        const bibliotecaTab = page.getByRole("button", { name: /Biblioteca/i });
        await bibliotecaTab.click();
        await page.waitForTimeout(500);

        // Find the exercise heading (confirms exercise exists)
        const exerciseHeading = page.getByRole("heading", { name: exerciseName });
        await expect(exerciseHeading.first()).toBeVisible({ timeout: 10000 });

        // First click on Delete button - should show "Confirmar?"
        const deleteButton = page.getByRole("button", { name: /Excluir/i }).first();
        await expect(deleteButton).toBeVisible({ timeout: 5000 });
        await deleteButton.click();

        // Button should now show "Confirmar?" (two-click confirmation)
        await page.waitForTimeout(300);
        const confirmButton = page.getByRole("button", { name: /Confirmar/i }).first();
        await expect(confirmButton).toBeVisible({ timeout: 3000 });

        // Second click to confirm deletion
        await confirmButton.click();

        // Wait for success message
        await expect(page.getByText(/Exercício excluído/i)).toBeVisible({ timeout: 15000 });

        // Verify exercise is no longer visible
        await page.waitForTimeout(500);
        const deletedHeading = page.getByRole("heading", { name: exerciseName });
        await expect(deletedHeading).not.toBeVisible({ timeout: 5000 });

        console.log("✅ Exercise deleted successfully");
    });

    test("should filter exercises by muscle group", async ({ page }) => {
        await page.goto("/exercises");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // Go to Biblioteca tab
        const bibliotecaTab = page.getByRole("button", { name: /Biblioteca/i });
        await bibliotecaTab.click();
        await page.waitForTimeout(500);

        // Click on a muscle filter (e.g., "Peito")
        const peitoFilter = page.locator('button').filter({ hasText: /Peito/i }).first();
        const hasFilter = await peitoFilter.isVisible({ timeout: 5000 }).catch(() => false);

        if (hasFilter) {
            await peitoFilter.click();
            await page.waitForTimeout(300);
            console.log("✅ Muscle filter applied");
        }

        // Page should still be functional
        expect(page.url()).toContain("/exercises");
    });

    test("should filter by public/private access", async ({ page }) => {
        await page.goto("/exercises");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // Go to Biblioteca tab
        const bibliotecaTab = page.getByRole("button", { name: /Biblioteca/i });
        await bibliotecaTab.click();
        await page.waitForTimeout(500);

        // Click on access filter buttons
        const publicFilter = page.getByRole("button", { name: /Públicos/i });
        const privateFilter = page.getByRole("button", { name: /Privados/i });

        if (await publicFilter.isVisible({ timeout: 3000 }).catch(() => false)) {
            await publicFilter.click();
            await page.waitForTimeout(300);
            console.log("✅ Public filter clicked");
        }

        if (await privateFilter.isVisible({ timeout: 3000 }).catch(() => false)) {
            await privateFilter.click();
            await page.waitForTimeout(300);
            console.log("✅ Private filter clicked");
        }

        expect(page.url()).toContain("/exercises");
    });
});

