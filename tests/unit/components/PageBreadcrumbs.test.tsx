/**
 * @vitest-environment jsdom
 */
// tests/unit/components/PageBreadcrumbs.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import PageBreadcrumbs from "@/components/PageBreadcrumbs";

describe("PageBreadcrumbs", () => {
    it("should render nothing when items is empty", () => {
        const { container } = render(<PageBreadcrumbs items={[]} />);

        expect(container.firstChild).toBeNull();
    });

    it("should render single breadcrumb item", () => {
        render(<PageBreadcrumbs items={[{ label: "Home" }]} />);

        expect(screen.getByText("Home")).toBeInTheDocument();
    });

    it("should render multiple breadcrumb items with separators", () => {
        render(
            <PageBreadcrumbs
                items={[
                    { label: "Home", href: "/" },
                    { label: "Products", href: "/products" },
                    { label: "Product Details" },
                ]}
            />
        );

        expect(screen.getByText("Home")).toBeInTheDocument();
        expect(screen.getByText("Products")).toBeInTheDocument();
        expect(screen.getByText("Product Details")).toBeInTheDocument();
        // Should have 2 separators for 3 items (ChevronRight icons)
        const separators = document.querySelectorAll(".lucide-chevron-right");
        expect(separators).toHaveLength(2);
    });

    it("should render links for items with href except last item", () => {
        render(
            <PageBreadcrumbs
                items={[
                    { label: "Home", href: "/" },
                    { label: "Products", href: "/products" },
                    { label: "Current Page" },
                ]}
            />
        );

        const homeLink = screen.getByRole("link", { name: "Home" });
        expect(homeLink).toHaveAttribute("href", "/");

        const productsLink = screen.getByRole("link", { name: "Products" });
        expect(productsLink).toHaveAttribute("href", "/products");

        // Last item should not be a link even with href
        expect(screen.queryByRole("link", { name: "Current Page" })).not.toBeInTheDocument();
    });

    it("should not render links for items without href", () => {
        render(
            <PageBreadcrumbs
                items={[
                    { label: "Home" },
                    { label: "Products" },
                ]}
            />
        );

        expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });

    it("should have proper aria-label for accessibility", () => {
        render(<PageBreadcrumbs items={[{ label: "Home" }]} />);

        expect(screen.getByRole("navigation")).toHaveAttribute("aria-label", "Breadcrumb");
    });

    it("should not render separator before first item", () => {
        render(
            <PageBreadcrumbs
                items={[
                    { label: "Home" },
                    { label: "Products" },
                ]}
            />
        );

        // Should only have 1 separator between 2 items (ChevronRight icon)
        const separators = document.querySelectorAll(".lucide-chevron-right");
        expect(separators).toHaveLength(1);
    });
});
