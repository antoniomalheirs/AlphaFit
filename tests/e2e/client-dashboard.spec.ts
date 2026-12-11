import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";
import { ClientsPage } from "./pages";

/**
 * Client Dashboard E2E Tests
 * 
 * Tests the CLIENT role user experience (the student/aluno perspective)
 * 
 * Flow:
 * 1. Provider creates an account
 * 2. Provider creates a client WITH password (creates authUser with role=CLIENT)
 * 3. Client logs in with their credentials
 * 4. Client sees the Client Dashboard (Portal do Aluno)
 * 
 * Route: /app (renders ClientDashboard when role=CLIENT)
 */

test.setTimeout(180000);

test.describe("Client Dashboard (CLIENT role)", () => {
    let providerEmail: string;
    let providerPassword: string;
    let clientEmail: string;
    let clientPassword: string;
    let clientName: string;

    test.beforeEach(async ({ page }) => {
        const timestamp = Date.now();

        // Provider credentials
        providerEmail = `provider-${timestamp}@test.com`;
        providerPassword = "Provider123!";

        // Client credentials
        clientEmail = `client-${timestamp}@test.com`;
        clientPassword = "Client123!";
        clientName = `Aluno Teste ${timestamp}`;

        // 1. Create Provider account
        await createTestUserViaPage(page, providerEmail, providerPassword, "Provider Tester");
        await loginViaUI(page, providerEmail, providerPassword);

        // 2. Create a Client with password (this creates a User with role=CLIENT)
        const clientsPage = new ClientsPage(page);
        await clientsPage.goto();

        // Click to add new client
        await clientsPage.clickAddClient();

        // Fill the form with password to create auth login
        await page.getByPlaceholder("Ex.: José da Silva").fill(clientName);
        await page.getByPlaceholder("email@exemplo.com").fill(clientEmail);
        await page.getByPlaceholder("(00) 00000-0000").fill("11999998888");
        await page.getByPlaceholder("Senha para o cliente").fill(clientPassword);

        // Submit
        await page.getByRole("button", { name: "Cadastrar Cliente" }).click();

        // Wait for success
        await clientsPage.expectClientCreated();

        // 3. Logout from Provider account  
        // First navigate away to ensure page is stable
        await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => { });

        const logoutButton = page.getByRole("button", { name: /Sair/i }).first();
        if (await logoutButton.isVisible({ timeout: 10000 }).catch(() => false)) {
            await logoutButton.click();
            // Wait for redirect to login
            await page.waitForURL(/\/(login|register)/, { timeout: 15000 }).catch(() => { });
        } else {
            // Fallback: directly navigate to login
            await page.goto("/login");
        }
        await page.waitForLoadState("domcontentloaded");
    });

    test("should login as CLIENT and see Client Dashboard", async ({ page }) => {
        // Login as CLIENT
        await loginViaUI(page, clientEmail, clientPassword);

        // Navigate to dashboard
        await page.goto("/app");
        await page.waitForLoadState("domcontentloaded");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // Verify CLIENT dashboard is shown (not Provider dashboard)
        // The Client dashboard has "Portal do Aluno" badge
        const portalDoAluno = page.getByText("Portal do Aluno");
        await expect(portalDoAluno).toBeVisible({ timeout: 15000 });

        console.log("✅ Client logged in and sees Portal do Aluno");
    });

    test("should display week progress section", async ({ page }) => {
        await loginViaUI(page, clientEmail, clientPassword);
        await page.goto("/app");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // Week progress section shows "Sua Semana"
        const weekSection = page.getByText("Sua Semana");
        await expect(weekSection).toBeVisible({ timeout: 15000 });

        // Should show day labels (Seg, Ter, etc or S, T in mobile)
        const semanaDays = page.getByText(/Seg|Ter|Qua|Qui|Sex|Sab|Dom/);
        expect(await semanaDays.count()).toBeGreaterThan(0);

        console.log("✅ Week progress section visible");
    });

    test("should display stats cards", async ({ page }) => {
        await loginViaUI(page, clientEmail, clientPassword);
        await page.goto("/app");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // Wait for Portal do Aluno first to ensure page is fully loaded
        await expect(page.getByText("Portal do Aluno")).toBeVisible({ timeout: 15000 });

        // Stats cards labels - use more specific locators
        // Look for the text inside the stats grid (3rd section with stats)
        const treinosLabel = page.locator('p').filter({ hasText: /^Treinos$/ });
        const concluidosLabel = page.locator('p').filter({ hasText: /^Concluídos$/ });
        const mensagensLabel = page.locator('p').filter({ hasText: /^Mensagens$/ });

        await expect(treinosLabel.first()).toBeVisible({ timeout: 10000 });
        await expect(concluidosLabel.first()).toBeVisible({ timeout: 10000 });
        await expect(mensagensLabel.first()).toBeVisible({ timeout: 10000 });

        console.log("✅ Stats cards visible");
    });

    test("should display today's workout section", async ({ page }) => {
        await loginViaUI(page, clientEmail, clientPassword);
        await page.goto("/app");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // "Treino de Hoje" section
        const todaySection = page.getByText("Treino de Hoje");
        await expect(todaySection).toBeVisible({ timeout: 15000 });

        // Since no tasks are assigned yet, should show empty message
        const emptyMessage = page.getByText(/Nenhum treino para hoje|0 tarefas/i);
        const hasEmpty = await emptyMessage.first().isVisible({ timeout: 5000 }).catch(() => false);

        if (hasEmpty) {
            console.log("✅ Today's section shows no tasks (expected for new client)");
        } else {
            console.log("✅ Today's section visible");
        }
    });

    test("should display quick actions", async ({ page }) => {
        await loginViaUI(page, clientEmail, clientPassword);
        await page.goto("/app");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // Quick access section
        await expect(page.getByText("Acesso Rápido")).toBeVisible({ timeout: 15000 });

        // Quick action links
        const treinosLink = page.getByRole("link", { name: "Treinos" });
        await expect(treinosLink.first()).toBeVisible({ timeout: 10000 });

        const evolucaoLink = page.getByRole("link", { name: "Evolução" });
        await expect(evolucaoLink.first()).toBeVisible({ timeout: 10000 });

        // Chat button (not a link, it's a button that opens modal)
        const chatButton = page.getByRole("button", { name: "Chat" });
        await expect(chatButton.first()).toBeVisible({ timeout: 10000 });

        console.log("✅ Quick actions visible");
    });

    test("should open chat task selection modal", async ({ page }) => {
        await loginViaUI(page, clientEmail, clientPassword);
        await page.goto("/app");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // Wait for page to be fully loaded
        await expect(page.getByText("Portal do Aluno")).toBeVisible({ timeout: 15000 });
        await expect(page.getByText("Acesso Rápido")).toBeVisible({ timeout: 10000 });

        // Click Chat button in the quick access section
        const chatButton = page.getByRole("button", { name: "Chat" });
        await expect(chatButton).toBeVisible({ timeout: 10000 });
        await chatButton.click();

        // Modal should open with "Falar com Treinador" heading
        const modalTitle = page.getByRole("heading", { name: "Falar com Treinador" });
        await expect(modalTitle).toBeVisible({ timeout: 10000 });

        // Since no tasks assigned, should show empty message
        await expect(page.getByText("Nenhum treino atribuído")).toBeVisible({ timeout: 10000 });

        // Close modal by clicking the backdrop (the modal's parent div with onClick)
        // The backdrop is the fixed div that covers the entire screen
        await page.locator('.fixed.inset-0').first().click({ position: { x: 10, y: 10 } });

        // Verify modal is closed
        await expect(modalTitle).not.toBeVisible({ timeout: 5000 });

        console.log("✅ Chat modal opens and closes correctly");
    });

    test("should navigate to client-tasks from quick action", async ({ page }) => {
        await loginViaUI(page, clientEmail, clientPassword);
        await page.goto("/app");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // Click "Treinos" link
        const treinosLink = page.getByRole("link", { name: "Treinos" });
        await expect(treinosLink.first()).toBeVisible({ timeout: 10000 });
        await treinosLink.first().click();

        // Should navigate to /client-tasks
        await expect(page).toHaveURL(/\/client-tasks/, { timeout: 15000 });

        console.log("✅ Navigation to client-tasks works");
    });

    test("should show greeting based on time of day", async ({ page }) => {
        await loginViaUI(page, clientEmail, clientPassword);
        await page.goto("/app");
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => { });

        // Should show one of the greetings with client name
        const greeting = page.getByText(/Bom dia|Boa tarde|Boa noite/i);
        await expect(greeting.first()).toBeVisible({ timeout: 15000 });

        console.log("✅ Greeting visible");
    });
});
