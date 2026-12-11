import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Performance Test API Route
 * 
 * This route bypasses authentication for k6 load testing.
 * ONLY works when:
 * 1. NODE_ENV is NOT 'production'
 * 2. PERF_TEST_ENABLED is explicitly 'true'
 * 3. Request includes valid X-Perf-Test-Key header
 * 
 * Usage:
 * k6 run with header: -H "X-Perf-Test-Key: YOUR_PERF_TEST_KEY"
 */

// SECURITY: No hardcoded fallback - key must be explicitly set in environment
const PERF_TEST_KEY = process.env.PERF_TEST_KEY;
const isProduction = process.env.NODE_ENV === "production";
const isPerfTestEnabled =
    !isProduction && process.env.PERF_TEST_ENABLED === "true";

function validatePerfTestKey(request: NextRequest): boolean {
    if (!isPerfTestEnabled) return false;

    // SECURITY: Require key to be set in environment
    if (!PERF_TEST_KEY) {
        console.warn("[SECURITY] PERF_TEST_KEY not set. Performance test bypass disabled.");
        return false;
    }
    const key = request.headers.get("x-perf-test-key");
    return key === PERF_TEST_KEY;
}

// Simulated user for testing
const TEST_USER = {
    id: "perf-test-user-id",
    email: "perftest@loadtest.com",
    name: "Performance Tester",
    role: "PROVIDER",
};

// GET /api/test/perf-check
// Test various database queries and return timing
export async function GET(request: NextRequest) {
    // Keep the endpoint hidden unless explicitly enabled outside production.
    if (!isPerfTestEnabled) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (!validatePerfTestKey(request)) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const startTime = Date.now();
    const results: Record<string, { duration: number; count?: number; error?: string }> = {};

    // Test 1: Simple count query
    try {
        const queryStart = Date.now();
        const clientCount = await prisma.client.count();
        results["clients_count"] = { duration: Date.now() - queryStart, count: clientCount };
    } catch (e) {
        results["clients_count"] = { duration: 0, error: (e as Error).message };
    }

    // Test 2: Exercise templates query
    try {
        const queryStart = Date.now();
        const exerciseCount = await prisma.exerciseTemplate.count();
        results["exercises_count"] = { duration: Date.now() - queryStart, count: exerciseCount };
    } catch (e) {
        results["exercises_count"] = { duration: 0, error: (e as Error).message };
    }

    // Test 3: Todos query
    try {
        const queryStart = Date.now();
        const todoCount = await prisma.todo.count();
        results["todos_count"] = { duration: Date.now() - queryStart, count: todoCount };
    } catch (e) {
        results["todos_count"] = { duration: 0, error: (e as Error).message };
    }

    // Test 4: Client tasks with relations
    try {
        const queryStart = Date.now();
        const taskCount = await prisma.clientTask.count();
        results["tasks_count"] = { duration: Date.now() - queryStart, count: taskCount };
    } catch (e) {
        results["tasks_count"] = { duration: 0, error: (e as Error).message };
    }

    // Test 5: Feedback query
    try {
        const queryStart = Date.now();
        const feedbackCount = await prisma.feedbackMessage.count();
        results["feedback_count"] = { duration: Date.now() - queryStart, count: feedbackCount };
    } catch (e) {
        results["feedback_count"] = { duration: 0, error: (e as Error).message };
    }

    // Test 6: Assessments query
    try {
        const queryStart = Date.now();
        const assessmentCount = await prisma.clientAssessment.count();
        results["assessments_count"] = { duration: Date.now() - queryStart, count: assessmentCount };
    } catch (e) {
        results["assessments_count"] = { duration: 0, error: (e as Error).message };
    }

    const totalDuration = Date.now() - startTime;

    return NextResponse.json({
        status: "ok",
        user: TEST_USER,
        totalDuration,
        queries: results,
        timestamp: new Date().toISOString(),
    });
}

// POST /api/test/perf-check
// Test database writes
export async function POST(request: NextRequest) {
    // Keep the endpoint hidden unless explicitly enabled outside production.
    if (!isPerfTestEnabled) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (!validatePerfTestKey(request)) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const startTime = Date.now();
    let body;

    try {
        body = await request.json();
    } catch {
        body = {};
    }

    const action = body.action || "echo";
    const results: Record<string, unknown> = {};

    switch (action) {
        case "echo":
            results["echo"] = body;
            break;

        case "create_todo":
            try {
                const queryStart = Date.now();
                // Get first user to associate todo with
                const user = await prisma.user.findFirst();
                if (user) {
                    const todo = await prisma.todo.create({
                        data: {
                            title: body.title || "K6 Perf Test Todo",
                            done: false,
                            userId: user.id,
                        },
                    });
                    results["created_todo"] = { id: todo.id, duration: Date.now() - queryStart };
                } else {
                    results["created_todo"] = { error: "No user found" };
                }
            } catch (e) {
                results["created_todo"] = { error: (e as Error).message };
            }
            break;

        case "stress_read":
            // Multiple rapid reads
            try {
                const queryStart = Date.now();
                const promises = [
                    prisma.client.count(),
                    prisma.exerciseTemplate.count(),
                    prisma.todo.count(),
                    prisma.clientTask.count(),
                    prisma.feedbackMessage.count(),
                ];
                await Promise.all(promises);
                results["stress_read"] = { duration: Date.now() - queryStart, queries: 5 };
            } catch (e) {
                results["stress_read"] = { error: (e as Error).message };
            }
            break;

        default:
            results["action"] = "unknown";
    }

    const totalDuration = Date.now() - startTime;

    return NextResponse.json({
        status: "ok",
        action,
        user: TEST_USER,
        totalDuration,
        results,
        timestamp: new Date().toISOString(),
    });
}
