/**
 * @vitest-environment jsdom
 */
// tests/unit/components/TodoClient.test.tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TodoClient from "@/components/TodoClient";

// Mock useTodos hook
const mockAdd = vi.fn();
const mockToggle = vi.fn();
const mockRemove = vi.fn();
const mockTodos = [
    { id: 1, title: "First Todo", done: false },
    { id: 2, title: "Second Todo", done: true },
];

vi.mock("@/features/todos/useTodos", () => ({
    useTodos: vi.fn(() => ({
        todos: mockTodos,
        loading: false,
        error: null,
        add: mockAdd,
        toggle: mockToggle,
        remove: mockRemove,
    })),
}));

// Mock useToast
const mockShowToast = vi.fn();
vi.mock("@/components/ui/toast", () => ({
    useToast: () => ({
        showToast: mockShowToast,
    }),
}));

// Mock framer-motion
vi.mock("framer-motion", () => ({
    motion: {
        li: ({ children, className, ...props }: any) => <li className={className} {...props}>{children}</li>,
        button: ({ children, className, onClick, ...props }: any) => <button className={className} onClick={onClick} {...props}>{children}</button>,
        p: ({ children, className, ...props }: any) => <p className={className} {...props}>{children}</p>,
        div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
        span: ({ className, ...props }: any) => <span className={className} {...props} />,
    },
    AnimatePresence: ({ children }: any) => <>{children}</>,
}));

// Mock haptic feedback
vi.mock("@/hooks/useHapticFeedback", () => ({
    haptic: vi.fn(),
}));

// Mock LoadingState component
vi.mock("@/components/states/AsyncStates", () => ({
    LoadingState: ({ message }: { message: string }) => (
        <div data-testid="loading-state">{message}</div>
    ),
}));

// Import after mocks
import { useTodos } from "@/features/todos/useTodos";

describe("TodoClient", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockAdd.mockResolvedValue({});
        mockToggle.mockResolvedValue({});
        mockRemove.mockResolvedValue({});
        (useTodos as any).mockReturnValue({
            todos: mockTodos,
            loading: false,
            error: null,
            add: mockAdd,
            toggle: mockToggle,
            remove: mockRemove,
        });
    });

    describe("Rendering", () => {
        it("should render header and description", () => {
            render(<TodoClient />);

            expect(screen.getByText(/Notas rápidas/i)).toBeInTheDocument();
            expect(screen.getByText(/Lista pessoal de tarefas/i)).toBeInTheDocument();
        });

        it("should render todo input field", () => {
            render(<TodoClient />);

            expect(screen.getByPlaceholderText(/Adicionar um lembrete rápido/i)).toBeInTheDocument();
        });

        it("should render Add button", () => {
            render(<TodoClient />);

            expect(screen.getByRole("button", { name: /Adicionar/i })).toBeInTheDocument();
        });

        it("should render todo list items", () => {
            render(<TodoClient />);

            expect(screen.getByText("First Todo")).toBeInTheDocument();
            expect(screen.getByText("Second Todo")).toBeInTheDocument();
        });

        it("should render statistics counters", () => {
            render(<TodoClient />);

            expect(screen.getByText("Total")).toBeInTheDocument();
            expect(screen.getByText("Pendentes")).toBeInTheDocument();
            expect(screen.getByText("Concluídas")).toBeInTheDocument();
        });

        it("should show loading state when loading", () => {
            (useTodos as any).mockReturnValue({
                todos: [],
                loading: true,
                error: null,
                add: mockAdd,
                toggle: mockToggle,
                remove: mockRemove,
            });

            render(<TodoClient />);

            expect(screen.getByTestId("loading-state")).toBeInTheDocument();
        });

        it("should show empty state when no todos", () => {
            (useTodos as any).mockReturnValue({
                todos: [],
                loading: false,
                error: null,
                add: mockAdd,
                toggle: mockToggle,
                remove: mockRemove,
            });

            render(<TodoClient />);

            expect(screen.getByText(/Nenhum lembrete por aqui ainda/i)).toBeInTheDocument();
        });
    });

    describe("Adding Todos", () => {
        it("should call add when Add button is clicked with valid input", async () => {
            const user = userEvent.setup();
            render(<TodoClient />);

            const input = screen.getByPlaceholderText(/Adicionar um lembrete rápido/i);
            await user.type(input, "New Todo");

            const addButton = screen.getByRole("button", { name: /^Adicionar$/i });
            await user.click(addButton);

            await waitFor(() => {
                expect(mockAdd).toHaveBeenCalledWith("New Todo");
            });
        });

        it("should call add when Enter key is pressed", async () => {
            const user = userEvent.setup();
            render(<TodoClient />);

            const input = screen.getByPlaceholderText(/Adicionar um lembrete rápido/i);
            await user.type(input, "New Todo{Enter}");

            await waitFor(() => {
                expect(mockAdd).toHaveBeenCalledWith("New Todo");
            });
        });

        it("should not call add with empty input", async () => {
            const user = userEvent.setup();
            render(<TodoClient />);

            const addButton = screen.getByRole("button", { name: /^Adicionar$/i });
            await user.click(addButton);

            expect(mockAdd).not.toHaveBeenCalled();
        });

        it("should not call add with whitespace-only input", async () => {
            const user = userEvent.setup();
            render(<TodoClient />);

            const input = screen.getByPlaceholderText(/Adicionar um lembrete rápido/i);
            await user.type(input, "   ");

            const addButton = screen.getByRole("button", { name: /^Adicionar$/i });
            await user.click(addButton);

            expect(mockAdd).not.toHaveBeenCalled();
        });

        it("should show success toast after adding todo", async () => {
            const user = userEvent.setup();
            render(<TodoClient />);

            const input = screen.getByPlaceholderText(/Adicionar um lembrete rápido/i);
            await user.type(input, "New Todo");

            const addButton = screen.getByRole("button", { name: /^Adicionar$/i });
            await user.click(addButton);

            await waitFor(() => {
                expect(mockShowToast).toHaveBeenCalledWith({
                    variant: "success",
                    description: "Lembrete criado com sucesso.",
                });
            });
        });

        it("should show error toast when add fails", async () => {
            mockAdd.mockRejectedValue(new Error("Failed"));
            const user = userEvent.setup();
            render(<TodoClient />);

            const input = screen.getByPlaceholderText(/Adicionar um lembrete rápido/i);
            await user.type(input, "New Todo");

            const addButton = screen.getByRole("button", { name: /^Adicionar$/i });
            await user.click(addButton);

            await waitFor(() => {
                expect(mockShowToast).toHaveBeenCalledWith({
                    variant: "error",
                    description: "Erro ao adicionar lembrete pessoal.",
                });
            });
        });

        it("should clear input after successful add", async () => {
            const user = userEvent.setup();
            render(<TodoClient />);

            const input = screen.getByPlaceholderText(/Adicionar um lembrete rápido/i) as HTMLInputElement;
            await user.type(input, "New Todo");

            const addButton = screen.getByRole("button", { name: /^Adicionar$/i });
            await user.click(addButton);

            await waitFor(() => {
                expect(input.value).toBe("");
            });
        });
    });

    describe("Toggling Todos", () => {
        it("should call toggle when toggle button is clicked", async () => {
            const user = userEvent.setup();
            render(<TodoClient />);

            // O checkbox agora é um button com aria-label específico
            const toggleButtons = screen.getAllByRole("button", { name: /Marcar como conclu.do|Marcar como pendente/i });
            await user.click(toggleButtons[0]);

            await waitFor(() => {
                expect(mockToggle).toHaveBeenCalledWith(
                    expect.objectContaining({ id: 1, title: "First Todo", done: false })
                );
            });
        });

        it("should show success toast after toggle", async () => {
            const user = userEvent.setup();
            render(<TodoClient />);

            const toggleButtons = screen.getAllByRole("button", { name: /Marcar como conclu.do|Marcar como pendente/i });
            await user.click(toggleButtons[0]);

            await waitFor(() => {
                expect(mockShowToast).toHaveBeenCalledWith(
                    expect.objectContaining({ variant: "success" })
                );
            });
        });

        it("should show error toast when toggle fails", async () => {
            mockToggle.mockRejectedValue(new Error("Failed"));
            const user = userEvent.setup();
            render(<TodoClient />);

            const toggleButtons = screen.getAllByRole("button", { name: /Marcar como conclu.do|Marcar como pendente/i });
            await user.click(toggleButtons[0]);

            await waitFor(() => {
                expect(mockShowToast).toHaveBeenCalledWith({
                    variant: "error",
                    description: "Erro ao atualizar lembrete.",
                });
            });
        });
    });

    describe("Removing Todos", () => {
        it("should call remove when Excluir button is clicked", async () => {
            const user = userEvent.setup();
            render(<TodoClient />);

            const deleteButtons = screen.getAllByRole("button", { name: /Excluir lembrete/i });
            await user.click(deleteButtons[0]);

            await waitFor(() => {
                expect(mockRemove).toHaveBeenCalled();
            });
        });

        it("should show success toast after remove", async () => {
            const user = userEvent.setup();
            render(<TodoClient />);

            const deleteButtons = screen.getAllByRole("button", { name: /Excluir lembrete/i });
            await user.click(deleteButtons[0]);

            await waitFor(() => {
                expect(mockShowToast).toHaveBeenCalledWith({
                    variant: "success",
                    description: "Lembrete removido com sucesso.",
                });
            });
        });

        it("should show error toast when remove fails", async () => {
            mockRemove.mockRejectedValue(new Error("Failed"));
            const user = userEvent.setup();
            render(<TodoClient />);

            const deleteButtons = screen.getAllByRole("button", { name: /Excluir lembrete/i });
            await user.click(deleteButtons[0]);

            await waitFor(() => {
                expect(mockShowToast).toHaveBeenCalledWith({
                    variant: "error",
                    description: "Erro ao remover lembrete.",
                });
            });
        });
    });

    describe("Error Handling", () => {
        it("should show error toast when there is an error", async () => {
            (useTodos as any).mockReturnValue({
                todos: [],
                loading: false,
                error: new Error("Failed to load"),
                add: mockAdd,
                toggle: mockToggle,
                remove: mockRemove,
            });

            render(<TodoClient />);

            await waitFor(() => {
                expect(mockShowToast).toHaveBeenCalledWith({
                    variant: "error",
                    description: "Não foi possível carregar suas tarefas pessoais. Tente novamente em instantes.",
                });
            });
        });
    });

    describe("safeTodos defense", () => {
        it("should handle non-array todos gracefully", () => {
            (useTodos as any).mockReturnValue({
                todos: null,
                loading: false,
                error: null,
                add: mockAdd,
                toggle: mockToggle,
                remove: mockRemove,
            });

            expect(() => render(<TodoClient />)).not.toThrow();
            expect(screen.getByText(/Nenhum lembrete por aqui ainda/i)).toBeInTheDocument();
        });

        it("should handle { data: array } shape from API", () => {
            (useTodos as any).mockReturnValue({
                todos: { data: [{ id: 1, title: "Test", done: false }] },
                loading: false,
                error: null,
                add: mockAdd,
                toggle: mockToggle,
                remove: mockRemove,
            });

            render(<TodoClient />);
            expect(screen.getByText("Test")).toBeInTheDocument();
        });
    });
});
