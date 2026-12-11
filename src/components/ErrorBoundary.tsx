// src/components/ErrorBoundary.tsx
"use client";

import { Component, type ReactNode } from "react";
import { ErrorState } from "@/components/states/AsyncStates";

type Props = {
    children: ReactNode;
    fallback?: ReactNode;
    /** Optional: custom error message */
    errorMessage?: string;
    /** Optional: show retry button */
    showRetry?: boolean;
    /** Optional: callback when error occurs */
    onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
};

type State = {
    hasError: boolean;
};

/**
 * Error Boundary component that catches JavaScript errors in child components.
 * Prevents entire app from crashing when one feature fails.
 * 
 * Usage:
 * ```tsx
 * <ErrorBoundary errorMessage="Erro ao carregar clientes">
 *   <ClientGrid />
 * </ErrorBoundary>
 * ```
 */
class ErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(): State {
        return { hasError: true };
    }

    componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
        // Log error for debugging
        console.error("[ErrorBoundary] Caught error:", error, errorInfo);

        // Call optional callback
        this.props.onError?.(error, errorInfo);
    }

    handleRetry = (): void => {
        this.setState({ hasError: false });
    };

    render(): ReactNode {
        if (this.state.hasError) {
            // Custom fallback if provided
            if (this.props.fallback) {
                return this.props.fallback;
            }

            // Default fallback UI
            return (
                <ErrorState
                    title={this.props.errorMessage || "Algo deu errado"}
                    description="Ocorreu um erro ao carregar este conteúdo."
                    onRetry={this.props.showRetry !== false ? this.handleRetry : undefined}
                />
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;

/**
 * Wrapper function for easy usage with features
 * 
 * Usage:
 * ```tsx
 * export default withErrorBoundary(ClientGrid, "Erro ao carregar clientes");
 * ```
 */
export function withErrorBoundary<P extends object>(
    WrappedComponent: React.ComponentType<P>,
    errorMessage?: string
): React.FC<P> {
    return function WithErrorBoundary(props: P) {
        return (
            <ErrorBoundary errorMessage={errorMessage}>
                <WrappedComponent {...props} />
            </ErrorBoundary>
        );
    };
}
