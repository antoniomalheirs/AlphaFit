// src/lib/metrics.ts
// Prometheus-compatible metrics for Grafana/monitoring

import { Registry, Counter, Histogram, Gauge, collectDefaultMetrics } from "prom-client";

// Create a new registry to avoid conflicts
export const metricsRegistry = new Registry();

// Collect default Node.js metrics (memory, CPU, event loop)
collectDefaultMetrics({
    register: metricsRegistry,
    prefix: "perfalphit_",
});

// ============================================
// HTTP Request Metrics
// ============================================

export const httpRequestsTotal = new Counter({
    name: "perfalphit_http_requests_total",
    help: "Total number of HTTP requests",
    labelNames: ["method", "route", "status_code"] as const,
    registers: [metricsRegistry],
});

export const httpRequestDuration = new Histogram({
    name: "perfalphit_http_request_duration_seconds",
    help: "HTTP request duration in seconds",
    labelNames: ["method", "route"] as const,
    buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    registers: [metricsRegistry],
});

// ============================================
// Authentication Metrics
// ============================================

export const authAttempts = new Counter({
    name: "perfalphit_auth_attempts_total",
    help: "Total authentication attempts",
    labelNames: ["method", "result"] as const, // method: password, 2fa | result: success, failure
    registers: [metricsRegistry],
});

export const activeSessions = new Gauge({
    name: "perfalphit_active_sessions",
    help: "Number of active user sessions",
    registers: [metricsRegistry],
});

// ============================================
// Rate Limiting Metrics
// ============================================

export const rateLimitHits = new Counter({
    name: "perfalphit_rate_limit_hits_total",
    help: "Total rate limit hits",
    labelNames: ["route", "backend"] as const, // backend: redis, memory, unavailable
    registers: [metricsRegistry],
});

// ============================================
// Database Metrics
// ============================================

export const dbQueryDuration = new Histogram({
    name: "perfalphit_db_query_duration_seconds",
    help: "Database query duration in seconds",
    labelNames: ["operation", "model"] as const, // operation: findMany, create, etc.
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1],
    registers: [metricsRegistry],
});

export const dbQueries = new Counter({
    name: "perfalphit_db_queries_total",
    help: "Total database queries",
    labelNames: ["operation", "model"] as const,
    registers: [metricsRegistry],
});

// ============================================
// Business Metrics
// ============================================

export const clientsTotal = new Gauge({
    name: "perfalphit_clients_total",
    help: "Total number of clients in the system",
    registers: [metricsRegistry],
});

export const tasksCompleted = new Counter({
    name: "perfalphit_tasks_completed_total",
    help: "Total workout tasks completed",
    labelNames: ["training_type"] as const,
    registers: [metricsRegistry],
});

export const pushNotificationsSent = new Counter({
    name: "perfalphit_push_notifications_sent_total",
    help: "Total push notifications sent",
    labelNames: ["result"] as const, // success, failure
    registers: [metricsRegistry],
});

// ============================================
// Error Metrics
// ============================================

export const errorsTotal = new Counter({
    name: "perfalphit_errors_total",
    help: "Total application errors",
    labelNames: ["type", "route"] as const, // type: validation, auth, db, unknown
    registers: [metricsRegistry],
});

// ============================================
// Helper Functions
// ============================================

/**
 * Record an HTTP request metric
 */
export function recordHttpRequest(
    method: string,
    route: string,
    statusCode: number,
    durationMs: number
) {
    httpRequestsTotal.inc({ method, route, status_code: String(statusCode) });
    httpRequestDuration.observe({ method, route }, durationMs / 1000);
}

/**
 * Record a rate limit hit
 */
export function recordRateLimitHit(route: string, backend: "redis" | "memory" | "unavailable") {
    rateLimitHits.inc({ route, backend });
}

/**
 * Record a database query
 */
export function recordDbQuery(operation: string, model: string, durationMs: number) {
    dbQueries.inc({ operation, model });
    dbQueryDuration.observe({ operation, model }, durationMs / 1000);
}

/**
 * Record an error
 */
export function recordError(type: string, route: string) {
    errorsTotal.inc({ type, route });
}

/**
 * Get all metrics in Prometheus format
 */
export async function getMetrics(): Promise<string> {
    return metricsRegistry.metrics();
}

/**
 * Get metrics content type
 */
export function getMetricsContentType(): string {
    return metricsRegistry.contentType;
}
