// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import useSWR from "swr";
import { useTodos } from "@/features/todos/useTodos";
import * as api from "@/features/todos/api";

vi.mock("swr", () => ({ default: vi.fn() }));
vi.mock("@/features/todos/api", () => ({
    listTodos: vi.fn(),
    createTodo: vi.fn(),
    toggleTodo: vi.fn(),
    deleteTodo: vi.fn(),
}));

describe("useTodos", () => {
    const mockMutate = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        (useSWR as any).mockReturnValue({
            data: [],
            isLoading: false,
            error: null,
            mutate: mockMutate
        });
    });

    it("should add todo and mutate", async () => {
        const { result } = renderHook(() => useTodos());

        await result.current.add("New Task");

        expect(api.createTodo).toHaveBeenCalledWith("New Task");
        expect(mockMutate).toHaveBeenCalled();
    });

    it("should not add empty todo", async () => {
        const { result } = renderHook(() => useTodos());

        await result.current.add("   "); // Empty string

        expect(api.createTodo).not.toHaveBeenCalled();
        expect(mockMutate).not.toHaveBeenCalled();
    });

    it("should toggle todo and mutate", async () => {
        const { result } = renderHook(() => useTodos());
        const todo = { id: 1, title: "T", completed: false } as any;

        await result.current.toggle(todo);

        expect(api.toggleTodo).toHaveBeenCalledWith(todo);
        expect(mockMutate).toHaveBeenCalled();
    });

    it("should remove todo and mutate", async () => {
        const { result } = renderHook(() => useTodos());

        await result.current.remove(123);

        expect(api.deleteTodo).toHaveBeenCalledWith(123);
        expect(mockMutate).toHaveBeenCalled();
    });
});
