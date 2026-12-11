
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import ProviderDashboard from "@/features/dashboard/components/ProviderDashboard";
import { useClients } from "@/features/clients/useClients";
import { useFeedbackThreads } from "@/features/feedback/useFeedbackThreads";
import useSWR from "swr";
import { vi, describe, it, expect, beforeEach } from "vitest";

// Mock hooks
vi.mock("@/features/clients/useClients", () => ({
    useClients: vi.fn(),
}));

vi.mock("@/features/feedback/useFeedbackThreads", () => ({
    useFeedbackThreads: vi.fn(),
}));
vi.mock("swr", () => ({ default: vi.fn() }));

// Mock Link to avoid errors
vi.mock("next/link", () => ({
    default: ({ children, href }: { children: React.ReactNode; href: string }) => (
        <a href={href}>{children}</a>
    ),
}));

describe("ProviderDashboard", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useSWR).mockReturnValue({ data: null, isLoading: false } as any);
    });

    it("should render loading state correctly", () => {
        vi.mocked(useSWR).mockReturnValue({ data: undefined, isLoading: true } as any);
        (useClients as any).mockReturnValue({ clients: [], loading: true });
        (useFeedbackThreads as any).mockReturnValue({ threads: [], loading: true });

        const { container } = render(<ProviderDashboard userId="prov-1" role="PROVIDER" userName="Coach" />);

        // Check for spinners (animate-spin class used by Loader2)
        const spinners = container.getElementsByClassName("animate-spin");
        expect(spinners.length).toBeGreaterThan(0);
    });

    it("should render active clients stats", () => {
        (useClients as any).mockReturnValue({
            clients: [
                { id: 1, name: "Client 1", active: true, taskStats: { total: 10, done: 5 } },
                { id: 2, name: "Client 2", active: false, taskStats: { total: 0, done: 0 } },
            ],
            loading: false,
        });
        vi.mocked(useSWR).mockReturnValue({ data: { activeClients: 1, totalClients: 2, pendingTasks: 5, completedTasks: 5 }, isLoading: false } as any);
        (useFeedbackThreads as any).mockReturnValue({ threads: [], loading: false });

        render(<ProviderDashboard userId="prov-1" role="PROVIDER" userName="Coach" />);

        // Stats:
        // Active Clients: 1
        // Total: 2

        // Use getAllByText for "1" as it might appear in active count or feedback count
        const ones = screen.getAllByText("1");
        expect(ones.length).toBeGreaterThan(0);

        expect(screen.getByText("Alunos Ativos")).toBeInTheDocument();
        expect(screen.getByText(/2 totais/i)).toBeInTheDocument();
    });

    it("should render pending tasks and feedback stats", () => {
        (useClients as any).mockReturnValue({
            clients: [
                { id: 1, name: "Client 1", active: true, taskStats: { total: 10, done: 5 } }, // 5 pending
            ],
            loading: false,
        });
        vi.mocked(useSWR).mockReturnValue({ data: { activeClients: 1, totalClients: 1, pendingTasks: 5, completedTasks: 5 }, isLoading: false } as any);

        // Feedback mock
        (useFeedbackThreads as any).mockReturnValue({
            threads: [
                { id: "th1", messages: [{ isFromClient: true }] } // 1 unread
            ],
            loading: false
        });

        render(<ProviderDashboard userId="prov-1" role="PROVIDER" userName="Coach" />);

        // Pending Tasks: 5 (Total 10 - Done 5 = 5)
        // Feedback: 1

        const fives = screen.getAllByText("5");
        expect(fives.length).toBeGreaterThan(0);

        const ones = screen.getAllByText("1");
        expect(ones.length).toBeGreaterThan(0);
    });
});
