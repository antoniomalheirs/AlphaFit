/**
 * Base Page Object
 * 
 * Provides common functionality for all page objects.
 */
import { Page, expect } from "@playwright/test";

export abstract class BasePage {
    constructor(protected page: Page) { }

    /**
     * Navigate to the page
     */
    abstract goto(): Promise<void>;

    /**
     * Wait for page to be fully loaded
     */
    protected async waitForLoad() {
        await this.page.waitForLoadState("domcontentloaded");
    }

    /**
     * Expect a toast message to appear
     */
    async expectToast(text: string | RegExp, timeout = 15000) {
        await expect(this.page.getByText(text).first()).toBeVisible({ timeout });
    }

    /**
     * Expect success toast
     */
    async expectSuccessToast(text: string | RegExp) {
        await this.expectToast(text);
    }

    /**
     * Expect error toast
     */
    async expectErrorToast(text: string | RegExp) {
        await this.expectToast(text);
    }

    /**
     * Get current URL
     */
    getUrl() {
        return this.page.url();
    }

    /**
     * Expect to be on specific URL pattern
     */
    async expectUrl(pattern: RegExp) {
        await expect(this.page).toHaveURL(pattern);
    }
}
