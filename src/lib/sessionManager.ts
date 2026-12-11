// src/lib/sessionManager.ts
import { prisma } from "@/lib/prisma";
import { UAParser } from "ua-parser-js";

/**
 * Parse user agent to get device name
 */
export function parseDeviceName(userAgent: string | null): string {
    if (!userAgent) return "Unknown Device";

    const parser = new UAParser(userAgent);
    const browser = parser.getBrowser();
    const os = parser.getOS();

    const browserName = browser.name || "Unknown Browser";
    const osName = os.name || "Unknown OS";

    return `${browserName} on ${osName}`;
}

/**
 * Create or update a user session
 */
export async function recordUserSession(params: {
    userId: string;
    sessionToken: string;
    ipAddress?: string | null;
    userAgent?: string | null;
}): Promise<void> {
    const { userId, sessionToken, ipAddress, userAgent } = params;
    const deviceName = parseDeviceName(userAgent ?? null);

    try {
        await prisma.userSession.upsert({
            where: { sessionToken },
            update: {
                lastActive: new Date(),
                ipAddress: ipAddress ?? undefined,
                userAgent: userAgent ?? undefined,
                deviceName,
            },
            create: {
                userId,
                sessionToken,
                ipAddress: ipAddress ?? undefined,
                userAgent: userAgent ?? undefined,
                deviceName,
            },
        });
    } catch (error) {
        console.error("[SessionManager] Failed to record session:", error);
        throw error;
    }
}

/**
 * Check if a session has been revoked
 */
export async function isSessionRevoked(sessionToken: string): Promise<boolean> {
    const session = await prisma.userSession.findUnique({
        where: { sessionToken },
        select: { isRevoked: true },
    });

    // A token without a corresponding server-side record cannot be trusted.
    return session?.isRevoked ?? true;
}

/**
 * Get all active sessions for a user
 */
export async function getUserSessions(userId: string) {
    return prisma.userSession.findMany({
        where: {
            userId,
            isRevoked: false,
        },
        orderBy: { lastActive: "desc" },
        select: {
            id: true,
            sessionToken: true,
            ipAddress: true,
            userAgent: true,
            deviceName: true,
            lastActive: true,
            createdAt: true,
        },
    });
}

/**
 * Revoke a specific session
 */
export async function revokeSession(sessionId: string, userId: string): Promise<boolean> {
    try {
        const result = await prisma.userSession.updateMany({
            where: {
                id: sessionId,
                userId, // Ensure user can only revoke their own sessions
            },
            data: { isRevoked: true },
        });

        return result.count > 0;
    } catch (error) {
        console.error("[SessionManager] Failed to revoke session:", error);
        return false;
    }
}

/**
 * Revoke all sessions except the current one
 */
export async function revokeAllOtherSessions(
    userId: string,
    currentSessionToken: string
): Promise<number> {
    try {
        const result = await prisma.userSession.updateMany({
            where: {
                userId,
                sessionToken: { not: currentSessionToken },
                isRevoked: false,
            },
            data: { isRevoked: true },
        });

        return result.count;
    } catch (error) {
        console.error("[SessionManager] Failed to revoke sessions:", error);
        return 0;
    }
}

/**
 * Clean up old revoked sessions (for cron job)
 */
export async function cleanupOldSessions(daysOld: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    try {
        const result = await prisma.userSession.deleteMany({
            where: {
                OR: [
                    { isRevoked: true, lastActive: { lt: cutoffDate } },
                    { lastActive: { lt: cutoffDate } }, // Also clean up very old inactive sessions
                ],
            },
        });

        return result.count;
    } catch (error) {
        console.error("[SessionManager] Failed to cleanup sessions:", error);
        throw error;
    }
}
