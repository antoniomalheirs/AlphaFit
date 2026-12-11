
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    sendPushToUser,
    sendPushToRole
} from '@/lib/pushNotifications';
import { prisma } from '@/lib/prisma';
import webpush from 'web-push';

vi.hoisted(() => {
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'test-public-key';
    process.env.VAPID_PRIVATE_KEY = 'test-private-key';
});

// Mock Prisma
vi.mock('@/lib/prisma', () => ({
    prisma: {
        pushSubscription: {
            findMany: vi.fn(),
            delete: vi.fn().mockResolvedValue({}), // Fix: Must resolve to allow .catch()
        },
        user: {
            findMany: vi.fn(),
        },
    },
}));

// Mock Web Push
vi.mock('web-push', () => ({
    default: {
        setVapidDetails: vi.fn(),
        sendNotification: vi.fn(),
    }
}));

// Mock Firebase Admin dynamic import
const mockSendFCMMessage = vi.fn().mockResolvedValue(true);
vi.mock('@/lib/firebase-admin', () => ({
    sendFCMMessage: mockSendFCMMessage,
    isFirebaseConfigured: vi.fn().mockReturnValue(true),
}));

describe('pushNotifications', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('sendPushToUser', () => {
        const payload = { title: 'Hi', body: 'Msg' };

        it('should send via web-push for standard subscriptions', async () => {
            vi.mocked(prisma.pushSubscription.findMany).mockResolvedValue([
                { id: 1, endpoint: 'https://fcm.googleapis.com/fcm/send/test', userId: 'u1', p256dh: 'k', auth: 'a' }
            ] as any);

            const result = await sendPushToUser('u1', payload);

            expect(result.sent).toBe(1);
            expect(result.failed).toBe(0);
            expect(webpush.sendNotification).toHaveBeenCalled();
        });

        it('should delete subscription on 410 error', async () => {
            vi.mocked(prisma.pushSubscription.findMany).mockResolvedValue([
                { id: 1, endpoint: 'https://fcm.googleapis.com/fcm/send/test', userId: 'u1', p256dh: 'k', auth: 'a' }
            ] as any);

            const error410 = new Error('Gone');
            (error410 as any).statusCode = 410;
            vi.mocked(webpush.sendNotification).mockRejectedValue(error410);

            const result = await sendPushToUser('u1', payload);

            expect(result.failed).toBe(1);
            expect(prisma.pushSubscription.delete).toHaveBeenCalledWith({ where: { id: 1 } });
        });
    });

    describe('sendPushToRole', () => {
        it('should fetch users by role and send', async () => {
            vi.mocked(prisma.user.findMany).mockResolvedValue([{ id: 'u1' }, { id: 'u2' }] as any);
            vi.mocked(prisma.pushSubscription.findMany).mockResolvedValue([]);

            await sendPushToRole('CLIENT', { title: 'T', body: 'B' });

            expect(prisma.user.findMany).toHaveBeenCalledWith({
                where: { role: 'CLIENT' },
                select: { id: true }
            });
        });
    });
});
