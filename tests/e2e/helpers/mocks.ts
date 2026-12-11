import { Page } from "@playwright/test";

/**
 * Mock Data Factories for E2E Tests
 * 
 * Based on Prisma Schema - provides accurate mock data for API responses
 */

// Types based on Prisma schema
export type Role = "PROVIDER" | "CLIENT" | "ADMIN";
export type TrainingType = "COSTAS" | "PEITO" | "PERNAS" | "OMBRO" | "BRACOS" | "CORE" | "CARDIO" | "CORPO_TODO" | "GERAL";
export type MuscleGroup = "PEITO" | "COSTAS" | "PERNAS" | "OMBRO" | "BRACOS" | "CORE" | "GLUTEOS" | "CARDIO" | "OUTRO";

// Mock User following exact Prisma schema
export interface MockUser {
    id: string;
    name: string | null;
    email: string;
    emailVerified: string | null;
    image: string | null;
    username: string | null;
    role: Role;
    isPro: number;
    stripeCustomerId: string | null;
    stripeSubscriptionId: string | null;
    stripePriceId: string | null;
    stripeCancelAt: string | null;
}

// Mock Client following exact Prisma schema
export interface MockClient {
    id: number;
    ownerId: string;
    name: string;
    role: Role;
    email: string | null;
    phone: string | null;
    notes: string | null;
    active: boolean;
    authUserId: string | null;
    createdAt: string;
    updatedAt: string;
}

// Mock ClientTask following exact Prisma schema
export interface MockClientTask {
    id: number;
    title: string;
    description: string | null;
    done: boolean;
    daysOfWeek: any;
    dailyDone: any;
    clientId: number;
    ownerId: string;
    trainingType: TrainingType;
    createdAt: string;
    updatedAt: string;
}

// Mock ExerciseTemplate following exact Prisma schema
export interface MockExerciseTemplate {
    id: number;
    ownerId: string;
    name: string;
    description: string | null;
    videoUrl: string | null;
    imageUrl: string | null;
    tips: string | null;
    primaryMuscle: MuscleGroup;
    secondaryMuscles: string | null;
    sets: number;
    isPublic: boolean;
    createdAt: string;
    updatedAt: string;
}

// Mock ClientAssessment following exact Prisma schema
export interface MockClientAssessment {
    id: number;
    clientId: number;
    providerId: string;
    assessmentDate: string;
    weightKg: number | null;
    heightCm: number | null;
    bodyFatPct: number | null;
    bmi: number | null;
    chestCm: number | null;
    waistCm: number | null;
    hipCm: number | null;
    thighCm: number | null;
    armCm: number | null;
    notes: string | null;
    createdAt: string;
    updatedAt: string;
}

// Mock Todo following exact Prisma schema
export interface MockTodo {
    id: number;
    title: string;
    done: boolean;
    userId: string;
    createdAt: string;
    updatedAt: string;
}

// ============ FACTORIES ============

export function createMockUser(overrides: Partial<MockUser> = {}): MockUser {
    const timestamp = Date.now();
    return {
        id: `mock-user-${timestamp}`,
        name: "Test User",
        email: `test-${timestamp}@test.com`,
        emailVerified: null,
        image: null,
        username: `testuser_${timestamp}`,
        role: "PROVIDER",
        isPro: 0,
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        stripePriceId: null,
        stripeCancelAt: null,
        ...overrides
    };
}

export function createMockProUser(overrides: Partial<MockUser> = {}): MockUser {
    return createMockUser({
        isPro: 1,
        stripeCustomerId: `cus_mock_${Date.now()}`,
        stripeSubscriptionId: `sub_mock_${Date.now()}`,
        stripePriceId: "price_mock",
        ...overrides
    });
}

export function createMockClientUser(overrides: Partial<MockUser> = {}): MockUser {
    return createMockUser({
        role: "CLIENT",
        ...overrides
    });
}

export function createMockClient(ownerId: string, overrides: Partial<MockClient> = {}): MockClient {
    const timestamp = Date.now();
    const now = new Date().toISOString();
    return {
        id: Math.floor(Math.random() * 10000),
        ownerId,
        name: `Client ${timestamp}`,
        email: `client-${timestamp}@test.com`,
        phone: null,
        notes: null,
        role: "CLIENT",
        active: true,
        authUserId: null,
        createdAt: now,
        updatedAt: now,
        ...overrides
    };
}

export function createMockClientTask(clientId: number, ownerId: string, overrides: Partial<MockClientTask> = {}): MockClientTask {
    const now = new Date().toISOString();
    return {
        id: Math.floor(Math.random() * 10000),
        title: "Treino Mock",
        description: null,
        done: false,
        daysOfWeek: ["MONDAY", "WEDNESDAY", "FRIDAY"],
        dailyDone: {},
        clientId,
        ownerId,
        trainingType: "GERAL",
        createdAt: now,
        updatedAt: now,
        ...overrides
    };
}

export function createMockExercise(ownerId: string, overrides: Partial<MockExerciseTemplate> = {}): MockExerciseTemplate {
    const now = new Date().toISOString();
    return {
        id: Math.floor(Math.random() * 10000),
        ownerId,
        name: "Exercício Mock",
        description: "Descrição do exercício",
        videoUrl: null,
        imageUrl: null,
        tips: null,
        sets: 3,
        primaryMuscle: "PEITO",
        secondaryMuscles: null,
        isPublic: false,
        createdAt: now,
        updatedAt: now,
        ...overrides
    };
}

export function createMockAssessment(clientId: number, providerId: string, overrides: Partial<MockClientAssessment> = {}): MockClientAssessment {
    const now = new Date().toISOString();
    return {
        id: Math.floor(Math.random() * 10000),
        clientId,
        providerId,
        assessmentDate: now,
        weightKg: 75.5,
        heightCm: 175,
        bodyFatPct: 18.5,
        bmi: 24.7,
        chestCm: null,
        waistCm: null,
        hipCm: null,
        thighCm: null,
        armCm: null,
        notes: null,
        createdAt: now,
        updatedAt: now,
        ...overrides
    };
}

export function createMockTodo(userId: string, overrides: Partial<MockTodo> = {}): MockTodo {
    const now = new Date().toISOString();
    return {
        id: Math.floor(Math.random() * 10000),
        title: "Todo Mock",
        done: false,
        userId,
        createdAt: now,
        updatedAt: now,
        ...overrides
    };
}

// ============ ROUTE MOCKING HELPERS ============

/**
 * Mock /api/me to return a specific user
 */
export async function mockApiMe(page: Page, user: MockUser): Promise<void> {
    await page.route(/\/api\/me/, async (route) => {
        console.log(`[MOCK] Intercepting GET /api/me`);
        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ ok: true, data: user })
        });
    });
}

/**
 * Mock /api/clients to return a list of clients
 */
export async function mockApiClients(page: Page, clients: MockClient[]): Promise<void> {
    await page.route(/\/api\/clients/, async (route) => {
        console.log(`[MOCK] Intercepting GET /api/clients`);
        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ ok: true, data: clients })
        });
    });
}

/**
 * Mock /api/client-tasks to return a list of tasks
 */
export async function mockApiClientTasks(page: Page, tasks: MockClientTask[]): Promise<void> {
    await page.route(/\/api\/client-tasks/, async (route) => {
        console.log(`[MOCK] Intercepting GET /api/client-tasks`);
        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ ok: true, data: tasks })
        });
    });
}

/**
 * Mock /api/exercise-templates to return a list of exercises
 */
export async function mockApiExercises(page: Page, exercises: MockExerciseTemplate[]): Promise<void> {
    await page.route(/\/api\/exercise-templates/, async (route) => {
        console.log(`[MOCK] Intercepting GET /api/exercise-templates`);
        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ ok: true, data: exercises })
        });
    });
}

/**
 * Mock /api/todos to return a list of todos
 */
export async function mockApiTodos(page: Page, todos: MockTodo[]): Promise<void> {
    await page.route(/\/api\/todos/, async (route) => {
        console.log(`[MOCK] Intercepting GET /api/todos`);
        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ ok: true, data: todos })
        });
    });
}


/**
 * Mock Stripe checkout session
 */
export async function mockStripeCheckout(page: Page, redirectUrl: string = "/app?checkout=success"): Promise<void> {
    await page.route(/\/api\/checkout_sessions/, async (route) => {
        console.log(`[MOCK] Intercepted POST /api/checkout_sessions - redirecting to ${redirectUrl}`);
        await route.fulfill({
            status: 303,
            headers: { "Location": redirectUrl }
        });
    });
}

/**
 * Mock Stripe portal session
 */
export async function mockStripePortal(page: Page, redirectUrl: string = "/subscription?portal=mocked"): Promise<void> {
    await page.route(/\/api\/portal_session/, async (route) => {
        console.log(`[MOCK] Intercepted POST /api/portal_session - redirecting to ${redirectUrl}`);
        await route.fulfill({
            status: 303,
            headers: { "Location": redirectUrl }
        });
    });
}

/**
 * Mock API error response
 */
export async function mockApiError(page: Page, urlPattern: string, statusCode: number = 500, message: string = "Internal Error"): Promise<void> {
    const regex = new RegExp(urlPattern);
    await page.route(regex, async (route) => {
        console.log(`[MOCK] Intercepted ${urlPattern} - returning ERROR ${statusCode}: ${message}`);
        await route.fulfill({
            status: statusCode,
            contentType: "application/json",
            body: JSON.stringify({
                ok: false,
                error: { code: "ERROR", message }
            })
        });
    });
}

