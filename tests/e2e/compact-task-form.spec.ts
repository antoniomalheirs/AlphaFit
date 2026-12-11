import { test, expect } from "@playwright/test";
import { createTestUserViaPage, loginViaUI } from "./helpers/auth";

test.setTimeout(180000);

test("task form supports compact mobile create, edit and keyboard validation", async ({ page }) => {
    const timestamp = Date.now();
    const email = process.env.COMPACT_TASK_FORM_EMAIL ?? `compact-task-form-${timestamp}@test.com`;
    const password = process.env.COMPACT_TASK_FORM_PASSWORD ?? "CompactTask123!";
    const clientName = `Aluno Formulário ${timestamp}`;
    const originalTitle = `Treino compacto ${timestamp}`;
    const updatedTitle = `${originalTitle} atualizado`;

    await page.setViewportSize({ width: 390, height: 844 });
    if (!process.env.COMPACT_TASK_FORM_EMAIL) {
        await createTestUserViaPage(page, email, password, "Auditoria Formulário Compacto");
    }
    if (!page.url().includes("/app")) {
        try {
            await loginViaUI(page, email, password);
        } catch (error) {
            if (!page.url().includes("/app")) throw error;
        }
    }

    const clientResponse = await page.request.post("/api/clients", {
        headers: { Origin: new URL(page.url()).origin },
        data: {
            name: clientName,
            email: `compact-task-${timestamp}@client.test`,
            phone: "11999999999",
        },
    });
    expect(clientResponse.ok(), await clientResponse.text()).toBeTruthy();

    await page.goto("/client-tasks", { waitUntil: "domcontentloaded" });
    const clientCard = page.getByRole("button").filter({ hasText: clientName }).first();
    await expect(clientCard).toBeVisible({ timeout: 30000 });
    const pageRoot = page.locator("html");
    await expect(pageRoot).toHaveAttribute("data-theme", /^(light|dark)$/);
    const initialTheme = await pageRoot.getAttribute("data-theme");
    const themeToggle = page.getByRole("button", { name: /Mudar para tema/ });
    await themeToggle.click();
    await expect(pageRoot).toHaveAttribute("data-theme", initialTheme === "dark" ? "light" : "dark");
    expect(await page.evaluate(() => document.documentElement.scrollWidth), "theme switch does not introduce mobile overflow").toBeLessThanOrEqual(390);
    await page.getByRole("button", { name: /Mudar para tema/ }).click();
    await expect(pageRoot).toHaveAttribute("data-theme", initialTheme!);
    await clientCard.click();
    await expect(page.getByRole("button", { name: /Filtros/ }), "task list finishes loading before opening another step").toBeVisible({ timeout: 60000 });
    await page.getByRole("button", { name: "Nova", exact: true }).click();

    const title = page.getByLabel("Título da tarefa *");
    const createButton = page.getByRole("button", { name: "Criar Tarefa" });
    await expect(title).toBeVisible();
    await expect(createButton).toBeVisible();

    const submitHeight = await createButton.evaluate((element) => element.getBoundingClientRect().height);
    expect(submitHeight, "primary action has a comfortable mobile target").toBeGreaterThanOrEqual(44);

    await createButton.click();
    expect(await title.evaluate((element: HTMLInputElement) => element.validity.valueMissing), "empty title is reported by native validation").toBeTruthy();
    await expect(title).toBeFocused();

    await page.evaluate(() => {
        const viewport = window.visualViewport;
        if (!viewport) throw new Error("VisualViewport is unavailable in the browser");
        Object.defineProperty(viewport, "height", {
            configurable: true,
            get: () => Math.max(1, window.innerHeight - 300),
        });
        viewport.dispatchEvent(new Event("resize"));
    });
    const keyboardSave = page.getByRole("button", { name: "Criar Tarefa" });
    await expect(keyboardSave, "save action is lifted above an open mobile keyboard").toBeVisible();
    const keyboardSaveBounds = await keyboardSave.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, height: rect.height };
    });
    expect(keyboardSaveBounds.height, "floating save action keeps a 44px target").toBeGreaterThanOrEqual(44);
    expect(keyboardSaveBounds.bottom, "floating save action remains inside the reduced visual viewport").toBeLessThanOrEqual(544);
    await page.evaluate(() => {
        const viewport = window.visualViewport;
        if (!viewport) return;
        Reflect.deleteProperty(viewport, "height");
        viewport.dispatchEvent(new Event("resize"));
    });
    await expect(page.getByRole("button", { name: "Criar Tarefa" })).toHaveCount(1);

    // A reduced viewport height approximates the visible area while a mobile keyboard is open.
    await page.setViewportSize({ width: 390, height: 480 });
    await title.fill(originalTitle);
    await page.getByRole("button", { name: /Peito/ }).first().click();
    const monday = page.getByRole("button", { name: "Segunda-feira" });
    const mondayHeight = await monday.evaluate((element) => element.getBoundingClientRect().height);
    expect(mondayHeight, "day selector remains touch friendly").toBeGreaterThanOrEqual(44);
    await monday.click();

    await page.setViewportSize({ width: 1440, height: 900 });
    const desktopPadding = await title.locator("xpath=ancestor::form").evaluate((form) => getComputedStyle(form).paddingTop);
    expect(desktopPadding, "wide desktop keeps the original 32px form padding").toBe("32px");
    await expect(page.getByRole("heading", { name: /Nova Tarefa para/ }), "wide desktop restores the contextual form title").toBeVisible();
    await expect(page.getByText(/Defina o título, tipo de treino e os dias da semana/), "wide desktop restores the form description").toBeVisible();

    await page.setViewportSize({ width: 844, height: 390 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), "landscape form has no horizontal overflow").toBeLessThanOrEqual(844);
    await createButton.scrollIntoViewIfNeeded();
    await expect(createButton).toBeInViewport();
    await page.setViewportSize({ width: 390, height: 480 });
    await createButton.scrollIntoViewIfNeeded();
    await expect(createButton).toBeInViewport();
    page.on("response", (response) => {
        if (new URL(response.url()).pathname.startsWith("/api/client-tasks")) {
            console.log(`[compact-task-form] ${response.request().method()} ${new URL(response.url()).pathname} -> ${response.status()}`);
        }
    });
    page.on("requestfailed", (request) => {
        if (new URL(request.url()).pathname.startsWith("/api/client-tasks")) {
            console.log(`[compact-task-form] ${request.method()} ${new URL(request.url()).pathname} failed: ${request.failure()?.errorText ?? "unknown"}`);
        }
    });
    await createButton.click();
    await expect(page.getByText("Tarefa criada com sucesso")).toBeVisible({ timeout: 45000 });
    await expect(page.getByRole("heading", { name: originalTitle })).toBeVisible();

    await page.getByRole("button", { name: "Ver Exercícios" }).first().click();
    const exerciseDrawer = page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: originalTitle, exact: true }) });
    await expect(exerciseDrawer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(exerciseDrawer).not.toBeVisible();

    const edit = page.getByRole("button", { name: `Editar treino ${originalTitle}` });
    await edit.click();
    await expect(page.getByRole("heading", { name: "Detalhes da tarefa" })).toBeVisible();
    await expect(title).toHaveValue(originalTitle);
    await title.fill(updatedTitle);
    await page.getByRole("button", { name: "Atualizar Tarefa" }).click();
    await expect(page.getByText("Tarefa atualizada com sucesso!")).toBeVisible({ timeout: 30000 });
    await expect(page.getByRole("heading", { name: updatedTitle })).toBeVisible();
    await expect(page.getByRole("heading", { name: originalTitle, exact: true })).toHaveCount(0);
});
