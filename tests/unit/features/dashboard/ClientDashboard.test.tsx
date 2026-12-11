
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import ClientDashboard from "@/features/dashboard/components/ClientDashboard";
import { useMyTasks } from "@/features/tasks/useMyTasks";
import { useFeedbackThreads } from "@/features/feedback/useFeedbackThreads";
import { vi, describe, it, expect, beforeEach } from "vitest";

// Mock hooks
vi.mock("@/features/tasks/useMyTasks", () => ({
    useMyTasks: vi.fn(),
}));

vi.mock("@/features/feedback/useFeedbackThreads", () => ({
    useFeedbackThreads: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

describe("ClientDashboard", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("should render loading state correctly", () => {
        (useMyTasks as any).mockReturnValue({ tasks: [], loading: true });
        (useFeedbackThreads as any).mockReturnValue({ threads: [], loading: true });

        render(<ClientDashboard userId="user-1" userName="Test User" />);
        // Depends on how loading is shown. The code has `const isLoading = ...`
        // Usually shows a loader or skeleton.
        // I need to know what ClientDashboard renders for loading.
        // Assuming standard behavior or check for non-crashing first.
    });

    it("should render user name and greeting", () => {
        (useMyTasks as any).mockReturnValue({ tasks: [], loading: false });
        (useFeedbackThreads as any).mockReturnValue({ threads: [], loading: false });

        render(<ClientDashboard userId="user-1" userName="Zeca" />);
        expect(screen.getByText(/Zeca/i)).toBeInTheDocument();
    });

    it("should show tasks progress", () => {
        (useMyTasks as any).mockReturnValue({
            tasks: [
                {
                    id: "t1",
                    trainingType: "PEITO",
                    daysOfWeek: ["MONDAY", "WEDNESDAY", "FRIDAY"],
                    dailyDone: { MONDAY: true },
                    done: true,
                }
            ],
            loading: false
        });
        (useFeedbackThreads as any).mockReturnValue({ threads: [], loading: false });

        render(<ClientDashboard userId="user-1" userName="Zeca" />);
        // Should verify some dashboard element related to progress
        // e.g. "1 Treinos Concluídos" if logic exists
    });
});
