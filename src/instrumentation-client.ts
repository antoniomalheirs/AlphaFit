// This file configures the initialization of Sentry on the client.
// The config you add here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import { createSentryTracesSampler, parseSentrySampleRate, SENTRY_DATA_COLLECTION } from "@/lib/sentrySampling";

const isProduction = process.env.NODE_ENV === "production";
const tracesSampleRate = parseSentrySampleRate(
    process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE,
    isProduction ? 0.1 : 0,
);
const criticalTracesSampleRate = parseSentrySampleRate(
    process.env.NEXT_PUBLIC_SENTRY_CRITICAL_TRACES_SAMPLE_RATE,
    isProduction ? 0.25 : 0,
);

// Check if we're online - don't send anything if offline
const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;

// Only initialize Sentry if we have a DSN and we're online (or it's SSR)
if (process.env.NEXT_PUBLIC_SENTRY_DSN && !isOffline) {
    Sentry.init({
        dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

        // Setting this option to true will print useful information to the console while you're setting up Sentry.
        debug: false,

        tracesSampler(samplingContext) {
            if (!navigator.onLine) return 0;
            return createSentryTracesSampler(tracesSampleRate, criticalTracesSampleRate)(samplingContext);
        },
        dataCollection: SENTRY_DATA_COLLECTION,

        // You can remove this option if you're not planning to use the Session Replay feature:
        // Error events are still captured at the default 100% Sentry error rate; only their replays are sampled.
        replaysSessionSampleRate: parseSentrySampleRate(
            process.env.NEXT_PUBLIC_SENTRY_REPLAY_SESSION_SAMPLE_RATE,
            isProduction ? 0.05 : 0,
        ),

        // If the entire session is not sampled, use the below sample rate to sample
        // sessions when an error occurs.
        replaysOnErrorSampleRate: parseSentrySampleRate(
            process.env.NEXT_PUBLIC_SENTRY_REPLAY_ON_ERROR_SAMPLE_RATE,
            isProduction ? 0.5 : 0,
        ),

        // You can remove this option if you're not planning to use the Session Replay feature:
        integrations: [
            Sentry.replayIntegration({
                // Additional Replay configuration goes in here
                maskAllText: true,
                blockAllMedia: true,
            }),
        ],

        // Filter out known non-critical errors
        beforeSend(event) {
            // Don't send errors in development
            if (process.env.NODE_ENV === "development") {
                return null;
            }
            // Don't try to send events when offline - prevents ERR_INTERNET_DISCONNECTED spam
            if (typeof navigator !== 'undefined' && !navigator.onLine) {
                return null;
            }
            return event;
        },

    });
}

// Export hook for Next.js App Router navigation tracking
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
