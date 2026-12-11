import { test, expect, type BrowserContext } from "@playwright/test";
import { Client as PostgresClient } from "pg";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";

test.setTimeout(180000);

test("student can complete a workout set in the compact view", async ({ page }) => {
    const timestamp = Date.now();
    const email = `compact-student-${timestamp}@test.com`;
    const password = "CompactStudent123!";
    const clientName = `Aluno Compacto ${timestamp}`;
    const clientEmail = `compact-student-${timestamp}@client.test`;
    const taskTitle = `Treino de hoje ${timestamp}`;
    const exerciseName = `Série compacta ${timestamp}`;
    const db = new PostgresClient({ connectionString: process.env.DIRECT_URL });
    let studentContext: BrowserContext | undefined;
    let providerId: string | undefined;

    try {
        await db.connect();
        await page.setViewportSize({ width: 390, height: 844 });
        await createTestUserViaPage(page, email, password, "Treinador de Teste Compacto");
        if (!page.url().includes("/app")) await loginViaUI(page, email, password);

        const provider = await db.query<{ id: string }>('SELECT id FROM "User" WHERE email = $1', [email]);
        expect(provider.rowCount).toBe(1);
        providerId = provider.rows[0]!.id;

        const origin = new URL(page.url()).origin;
        const clientResponse = await page.request.post("/api/clients", {
            headers: { Origin: origin },
            data: { name: clientName, email: clientEmail, phone: "11999999999" },
        });
        expect(clientResponse.ok(), await clientResponse.text()).toBeTruthy();
        const clientEnvelope = await clientResponse.json();
        const clientId = Number((clientEnvelope.data ?? clientEnvelope).id);
        expect(clientId).toBeGreaterThan(0);

        const weekday = new Intl.DateTimeFormat("en-US", {
            weekday: "long",
            timeZone: "America/Sao_Paulo",
        }).format(new Date()).toUpperCase();
        const taskResponse = await page.request.post("/api/client-tasks", {
            headers: { Origin: origin },
            data: {
                clientId,
                title: taskTitle,
                trainingType: "GERAL",
                daysOfWeek: [weekday],
            },
        });
        expect(taskResponse.ok(), await taskResponse.text()).toBeTruthy();
        const taskEnvelope = await taskResponse.json();
        const taskId = Number((taskEnvelope.data ?? taskEnvelope).id);
        expect(taskId).toBeGreaterThan(0);

        const exerciseResponse = await page.request.post(`/api/client-tasks/${taskId}/exercises`, {
            headers: { Origin: origin },
            data: {
                customName: exerciseName,
                sets: 1,
                repsMin: 8,
                repsMax: 12,
                restSeconds: 60,
                exerciseType: "NORMAL",
            },
        });
        expect(exerciseResponse.ok(), await exerciseResponse.text()).toBeTruthy();

        // Reuse the synthetic account as the linked student, then re-authenticate
        // so NextAuth loads its CLIENT role from the database.
        await db.query('UPDATE "User" SET role = $1 WHERE id = $2', ["CLIENT", providerId]);
        await db.query('UPDATE "Client" SET "authUserId" = $1 WHERE id = $2', [providerId, clientId]);
        studentContext = await page.context().browser()!.newContext({
            baseURL: origin,
            viewport: { width: 390, height: 844 },
        });
        const studentPage = await studentContext.newPage();
        studentPage.on("response", (response) => {
            const pathname = new URL(response.url()).pathname;
            if (["/api/auth/session", "/api/my-tasks", `/api/client-tasks/${taskId}/exercises`].includes(pathname) || pathname === "/client-tasks" || pathname.includes("sets-progress") || pathname.endsWith("/day-done")) {
                console.log(`[compact-student] ${response.request().method()} ${pathname} -> ${response.status()}`);
            }
        });
        studentPage.on("pageerror", (error) => console.log(`[compact-student] page error: ${error.message}`));
        await studentPage.goto("/login", { waitUntil: "domcontentloaded" });
        await loginViaUI(studentPage, email, password);

        const sessionResponse = await studentPage.request.get("/api/auth/session");
        const session = await sessionResponse.json();
        console.log(`[compact-student] authenticated role: ${session.user?.role ?? "none"}`);
        expect(session.user?.role).toBe("CLIENT");
        const myTasksResponse = await studentPage.request.get("/api/my-tasks");
        const myTasksEnvelope = await myTasksResponse.json();
        const myTasks = myTasksEnvelope.data ?? myTasksEnvelope;
        console.log(`[compact-student] my-tasks titles: ${JSON.stringify(myTasks.map((task: { title: string }) => task.title))}`);
        expect(myTasks.some((task: { title: string }) => task.title === taskTitle)).toBeTruthy();

        await studentPage.goto("/client-tasks", { waitUntil: "domcontentloaded", timeout: 30000 });
        console.log(`[compact-student] route after load: ${studentPage.url()}`);
        await expect(studentPage.getByRole("heading", { name: "Seu plano de treinos" })).toBeVisible({ timeout: 30000 });
        const expandWorkout = studentPage.getByRole("button", { name: `Ver exercícios de ${taskTitle}` });
        await expect(expandWorkout).toBeVisible({ timeout: 30000 });
        const firstFold = await studentPage.evaluate(() => ({
            documentHeight: document.documentElement.scrollHeight,
            exerciseActionBottom: document.querySelector<HTMLButtonElement>('button[aria-label^="Ver exercícios de"]')?.getBoundingClientRect().bottom ?? null,
            bottomNavTop: [...document.querySelectorAll<HTMLElement>('nav[aria-label="Navegação principal"]')]
                .find((nav) => nav.getClientRects().length > 0)?.getBoundingClientRect().top ?? null,
        }));
        console.log(`[compact-student] first-fold metrics: ${JSON.stringify(firstFold)}`);
        expect(await studentPage.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
        expect(firstFold.exerciseActionBottom).toBeLessThanOrEqual(firstFold.bottomNavTop ?? 0);
        await studentPage.screenshot({ path: "test-results/compact-student-workout-390.png", fullPage: true });
        await expandWorkout.click();
        console.log(`[compact-student] expanded exercise list, route: ${studentPage.url()}`);

        const setButton = studentPage.getByRole("button", { name: `Série 1 ${exerciseName}` });
        await expect(setButton).toBeVisible({ timeout: 15000 });
        const targetSize = await setButton.evaluate((element) => {
            const rect = element.getBoundingClientRect();
            return Math.min(rect.width, rect.height);
        });
        expect(targetSize, "set control remains a 44px touch target").toBeGreaterThanOrEqual(44);
        await expect(setButton).toHaveAttribute("aria-pressed", "false");
        const setProgressSaved = studentPage.waitForResponse((response) => new URL(response.url()).pathname.includes("sets-progress") && response.request().method() === "PUT");
        await setButton.click();
        await expect(setButton).toHaveAttribute("aria-pressed", "true");
        const setProgressResponse = await setProgressSaved;
        expect(setProgressResponse.ok(), `set progress save failed: ${setProgressResponse.status()}`).toBeTruthy();

        const completeWorkout = studentPage.getByRole("checkbox", { name: new RegExp(`Marcar como concluído: ${taskTitle}`) });
        await expect(completeWorkout).toBeEnabled();
        const workoutCompletion = studentPage.waitForResponse((response) => new URL(response.url()).pathname.endsWith("/day-done") && response.request().method() === "PUT");
        await completeWorkout.locator("xpath=ancestor::label").click();
        const workoutResponse = await workoutCompletion;
        expect(workoutResponse.ok(), `workout completion save failed: ${workoutResponse.status()}`).toBeTruthy();
        await expect(studentPage.getByRole("checkbox", { name: new RegExp(`Desmarcar: ${taskTitle}`) })).toBeChecked();
        await expect(studentPage.getByText(/Treino marcado como concluído para este dia/i)).toBeVisible({ timeout: 30000 });
        expect(await studentPage.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    } finally {
        await studentContext?.close().catch(() => undefined);
        if (providerId) {
            await db.query('DELETE FROM "Client" WHERE "ownerId" = $1', [providerId]).catch(() => undefined);
            await db.query('DELETE FROM "User" WHERE id = $1', [providerId]).catch(() => undefined);
        }
        await db.end().catch(() => undefined);
    }
});
