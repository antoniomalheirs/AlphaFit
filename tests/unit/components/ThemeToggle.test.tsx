/**
 * @vitest-environment jsdom
 */
// tests/unit/components/ThemeToggle.test.tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeToggle } from "@/components/ThemeToggle";

// Mock ThemeProvider's useTheme hook
const mockToggleTheme = vi.fn();
let mockTheme = "light";

vi.mock("@/components/ThemeProvider", () => ({
    useTheme: () => ({
        theme: mockTheme,
        toggleTheme: mockToggleTheme,
    }),
}));

// Mock utils
vi.mock("@/lib/utils", () => ({
    cn: (...args: string[]) => args.filter(Boolean).join(" "),
}));

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
    motion: {
        div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    },
    AnimatePresence: ({ children }: any) => <>{children}</>,
}));

// Mock lucide-react icons
vi.mock("lucide-react", () => ({
    Moon: () => <span data-testid="moon-icon">Moon</span>,
    Sun: () => <span data-testid="sun-icon">Sun</span>,
}));

// Mock haptic feedback
vi.mock("@/hooks/useHapticFeedback", () => ({
    haptic: vi.fn(),
}));

describe("ThemeToggle", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockTheme = "light";
    });

    it("should render Moon icon when theme is light", () => {
        mockTheme = "light";
        render(<ThemeToggle />);

        expect(screen.getByTestId("moon-icon")).toBeInTheDocument();
    });

    it("should render Sun icon when theme is dark", () => {
        mockTheme = "dark";
        render(<ThemeToggle />);

        expect(screen.getByTestId("sun-icon")).toBeInTheDocument();
    });

    it("should have correct aria-label for light theme", () => {
        mockTheme = "light";
        render(<ThemeToggle />);

        const button = screen.getByRole("button");
        expect(button).toHaveAttribute("aria-label", "Mudar para tema escuro");
    });

    it("should have correct aria-label for dark theme", () => {
        mockTheme = "dark";
        render(<ThemeToggle />);

        const button = screen.getByRole("button");
        expect(button).toHaveAttribute("aria-label", "Mudar para tema claro");
    });

    it("should call toggleTheme when clicked", async () => {
        const user = userEvent.setup();
        render(<ThemeToggle />);

        const button = screen.getByRole("button");
        await user.click(button);

        expect(mockToggleTheme).toHaveBeenCalledTimes(1);
    });

    it("should accept and apply custom className", () => {
        render(<ThemeToggle className="custom-class" />);

        const button = screen.getByRole("button");
        expect(button.className).toContain("custom-class");
    });
});
