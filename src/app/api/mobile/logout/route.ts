import type { NextRequest } from 'next/server';
import { decode } from 'next-auth/jwt';
import { prisma } from '@/lib/prisma';
import { jsonError, ok } from '@/lib/httpResponses';
import { logInfo } from '@/lib/logger';

export async function POST(req: NextRequest) {
    const authorization = req.headers.get('authorization');
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    const secret = process.env.NEXTAUTH_SECRET;

    if (!token || !secret) {
        return jsonError({
            code: 'unauthorized',
            message: 'Sessão inválida ou expirada.',
            status: 401,
        });
    }

    let decoded;
    try {
        decoded = await decode({ token, secret });
    } catch {
        decoded = null;
    }
    const userId = typeof decoded?.sub === 'string' ? decoded.sub : null;
    const sessionId = typeof decoded?.sessionId === 'string' ? decoded.sessionId : null;
    if (!userId || !sessionId) {
        return jsonError({
            code: 'unauthorized',
            message: 'Sessão inválida ou expirada.',
            status: 401,
        });
    }

    try {
        await prisma.userSession.updateMany({
            where: { userId, sessionToken: sessionId, isRevoked: false },
            data: { isRevoked: true },
        });

        logInfo('mobile.logout.success', { userId });
        return ok({ success: true });
    } catch {
        return jsonError({
            code: 'logout_unavailable',
            message: 'Não foi possível encerrar a sessão no servidor.',
            status: 503,
        });
    }
}
