import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/clients/[id]/assessments/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as rateLimit from "@/lib/rateLimit";
import * as csrf from "@/lib/csrf";

// Mocks Globais
vi.mock("@/lib/prisma", () => {
    const mockPrisma = {
        client: { findFirst: vi.fn() },
        clientAssessment: { findMany: vi.fn(), create: vi.fn() },
    };
    return {
        CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
        prisma: mockPrisma,
        prismaBase: mockPrisma,
    };
});

vi.mock("@/lib/authz");
vi.mock("@/lib/rateLimit");
vi.mock("@/lib/csrf");
vi.mock("@/lib/audit", () => ({ recordAuditLog: vi.fn() }));

describe("API: /api/clients/[id]/assessments", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Setup default auth
        (authz.requireUser as any).mockResolvedValue({
            user: { id: "provider-1", role: "PROVIDER" }
        });
        // Setup rate limit pass
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
        // Setup CSRF pass
        (csrf.assertSameOrigin as any).mockReturnValue(null);
    });

    const createReq = (method: string, body?: any) => {
        return new Request("http://localhost/api/clients/1/assessments", {
            method,
            headers: { "Content-Type": "application/json" },
            body: body ? JSON.stringify(body) : undefined,
        });
    };

    const context = { params: Promise.resolve({ id: "1" }) };

    describe("GET", () => {
        it("should return list of assessments for authorized provider", async () => {
            // Mock Client exists and belongs to provider
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1 });
            // Mock Assessments
            const mockItems = [{ id: 101, weightKg: 80, bodyFatPct: 15 }];
            (prisma.clientAssessment.findMany as any).mockResolvedValue(mockItems);

            const req = createReq("GET");
            const res = await GET(req, context);

            expect(res.status).toBe(200);
            const json = await res.json();
            expect(json.data).toHaveLength(1);
            expect(json.data[0].id).toBe(101);
            expect(json.data[0].bodyFatPercent).toBe(15); // Check compat field
        });

        it("should return 404 if client not found (or not owned)", async () => {
            (prisma.client.findFirst as any).mockResolvedValue(null);

            const req = createReq("GET");
            const res = await GET(req, context);

            expect(res.status).toBe(404);
            const json = await res.json();
            // 404 geralmente retorna { error: { code: ... } } ou wrapper { ok: false, error: ... }
            // O código usa jsonError(), que retorna wrapper { ok: false, error: { ... } }
            expect(json.error.code).toBe("not_found");
        });
    });

    describe("POST", () => {
        it("should create assessment successfully", async () => {
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1 });
            (prisma.clientAssessment.create as any).mockResolvedValue({
                id: 200,
                weightKg: 80,
                heightCm: 180,
                bmi: 24.7,
                bodyFatPct: 15,
                assessmentDate: new Date().toISOString()
            });

            const body = {
                weightKg: 80,
                heightCm: 180,
                bodyFatPct: 15,
                assessmentDate: new Date().toISOString()
            };

            const req = createReq("POST", body);
            const res = await POST(req, context);

            expect(res.status).toBe(201);
            const json = await res.json();
            // console.log("POST Response Data:", JSON.stringify(json, null, 2));

            expect(json.data.item.bmi).toBe(24.7);

            // Verifica criação no banco com BMI calculado
            expect(prisma.clientAssessment.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    bmi: 24.7
                })
            }));
        });

        it("should return 400 validation error for invalid body", async () => {
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1 });

            const body = { weightKg: "invalid" }; // Wrong type
            const req = createReq("POST", body);
            const res = await POST(req, context);

            expect(res.status).toBe(400); // Validation error handled by ApiHandler -> parseBody
        });

        it("should respect rate limit", async () => {
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1 });
            (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: false });

            const req = createReq("POST", { weightKg: 80, assessmentDate: new Date() });
            const res = await POST(req, context);

            expect(res.status).toBe(429);
        });
    });
});
