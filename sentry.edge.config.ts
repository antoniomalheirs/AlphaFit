// This file configures the initialization of Sentry for edge features (middleware, edge routes, and so on).
// The config you add here will be used whenever one of the edge features is loaded.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import { createSentryTracesSampler, parseSentrySampleRate, SENTRY_DATA_COLLECTION } from "./src/lib/sentrySampling";

const isProduction = process.env.NODE_ENV === "production";
const tracesSampleRate = parseSentrySampleRate(process.env.SENTRY_TRACES_SAMPLE_RATE, isProduction ? 0.1 : 0);
const criticalTracesSampleRate = parseSentrySampleRate(
    process.env.SENTRY_CRITICAL_TRACES_SAMPLE_RATE,
    isProduction ? 0.25 : 0,
);

Sentry.init({
    dsn: process.env.SENTRY_DSN,

    // Setting this option to true will print useful information to the console while you're setting up Sentry.
    debug: false,

    tracesSampler: createSentryTracesSampler(tracesSampleRate, criticalTracesSampleRate),
    dataCollection: SENTRY_DATA_COLLECTION,
});
