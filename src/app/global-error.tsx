"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        Sentry.captureException(error);
    }, [error]);

    return (
        <html>
            <body>
                <div style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    minHeight: "100vh",
                    padding: "2rem",
                    fontFamily: "system-ui, sans-serif",
                    backgroundColor: "#0a0a0a",
                    color: "#fafafa",
                }}>
                    <h1 style={{ fontSize: "2rem", marginBottom: "1rem" }}>
                        Algo deu errado!
                    </h1>
                    <p style={{ color: "#a0a0a0", marginBottom: "2rem", textAlign: "center" }}>
                        Ocorreu um erro inesperado. Nossa equipe foi notificada.
                    </p>
                    <button
                        onClick={() => reset()}
                        style={{
                            padding: "0.75rem 1.5rem",
                            backgroundColor: "#3b82f6",
                            color: "white",
                            border: "none",
                            borderRadius: "0.5rem",
                            cursor: "pointer",
                            fontSize: "1rem",
                        }}
                    >
                        Tentar novamente
                    </button>
                </div>
            </body>
        </html>
    );
}
