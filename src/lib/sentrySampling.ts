type SamplingContext = {
  name: string;
  inheritOrSampleWith: (rate: number) => number;
};

// Keep the restrictive v10 defaults after upgrading to SDK v11, whose defaults
// collect user information, cookies, request bodies, and database query data.
export const SENTRY_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: {
    request: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
    response: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
  },
  httpBodies: [],
  urlQueryParams: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
  genAI: { inputs: false, outputs: false },
  databaseQueryData: false,
  graphQL: { document: false, variables: false },
};

export function parseSentrySampleRate(value: string | undefined, fallback: number): number {
  if (value == null || value.trim() === "") return fallback;
  const rate = Number(value);
  return Number.isFinite(rate) && rate >= 0 && rate <= 1 ? rate : fallback;
}

export function createSentryTracesSampler(baseRate: number, criticalRate: number) {
  return ({ name, inheritOrSampleWith }: SamplingContext) => {
    const transaction = name.toLowerCase();
    if (/\/(?:api\/)?(?:health|healthz|metrics)(?:\/|$|\?)/.test(transaction)) return false;

    const isCritical = /\/(?:api\/)?(?:auth|checkout|billing|stripe)(?:\/|$|\?)/.test(transaction);
    return inheritOrSampleWith(isCritical ? criticalRate : baseRate);
  };
}
