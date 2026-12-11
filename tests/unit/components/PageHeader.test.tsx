/**
 * @vitest-environment jsdom
 */
// tests/unit/components/PageHeader.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import PageHeader from "@/components/PageHeader";

describe("PageHeader", () => {
    it("should render title", () => {
        render(<PageHeader title="Test Title" />);

        expect(screen.getByRole("heading", { name: "Test Title" })).toBeInTheDocument();
    });

    it("should render eyebrow when provided", () => {
        render(<PageHeader title="Title" eyebrow="Category" />);

        expect(screen.getByText("Category")).toBeInTheDocument();
    });

    it("should not render eyebrow when not provided", () => {
        render(<PageHeader title="Title" />);

        expect(screen.queryByText("Category")).not.toBeInTheDocument();
    });

    it("should render description when provided", () => {
        render(<PageHeader title="Title" description="This is a description" />);

        expect(screen.getByText("This is a description")).toBeInTheDocument();
    });

    it("should not render description when not provided", () => {
        render(<PageHeader title="Title" />);

        expect(screen.queryByText(/description/i)).not.toBeInTheDocument();
    });

    it("should render rightSlot when provided", () => {
        render(
            <PageHeader
                title="Title"
                rightSlot={<button>Action</button>}
            />
        );

        expect(screen.getByRole("button", { name: "Action" })).toBeInTheDocument();
    });

    it("should not render rightSlot container when not provided", () => {
        const { container } = render(<PageHeader title="Title" />);

        // Should only have the main header and title div
        expect(container.querySelector(".gap-2")).not.toBeInTheDocument();
    });

    it("should apply custom className", () => {
        const { container } = render(<PageHeader title="Title" className="custom-class" />);

        const header = container.querySelector("header");
        expect(header?.className).toContain("custom-class");
    });
});
