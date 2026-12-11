import { test, expect } from "@playwright/test";

/**
 * Smoke Tests - Quick Page Load Verification
 * 
 * PURPOSE: Quickly verify all main pages load without auth.
 * These tests replace scattered "page loads" checks across multiple files.
 * 
 * Run this first to verify basic app health.
 */

test.setTimeout(30000);

test.describe("Smoke Tests - Public Pages", () => {
    test("login page loads", async ({ page }) => {
        await page.goto("/login");
        await expect(page.getByRole("button", { name: /Entrar/i })).toBeVisible({ timeout: 10000 });
    });

    test("register page loads", async ({ page }) => {
        await page.goto("/register");
        await expect(page.getByRole("button", { name: /Criar conta/i })).toBeVisible({ timeout: 10000 });
    });

    test("forgot-password page loads", async ({ page }) => {
        await page.goto("/forgot-password");
        await expect(page.getByPlaceholder(/email/i)).toBeVisible({ timeout: 10000 });
    });
});

test.describe("Smoke Tests - Protected Pages Redirect", () => {
    test("dashboard redirects to login", async ({ page }) => {
        await page.goto("/app");
        await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
    });

    test("clients redirects to login", async ({ page }) => {
        await page.goto("/clients");
        await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
    });

    test("profile redirects to login", async ({ page }) => {
        await page.goto("/profile");
        await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
    });

    test("exercises redirects to login", async ({ page }) => {
        await page.goto("/exercises");
        await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
    });
});
