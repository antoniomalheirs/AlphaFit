export const MAX_OFFSET_SKIP = 10_000;
export const MAX_PAGE_SIZE = 100;

export type OffsetPagination = {
  limit: number;
  skip: number;
};

/** Returns null for malformed or unbounded offset pagination parameters. */
export function parseOffsetPagination(
  params: URLSearchParams,
  defaultLimit: number,
): OffsetPagination | null {
  const rawLimit = params.get("limit");
  const rawSkip = params.get("skip");
  const limit = rawLimit === null ? defaultLimit : Number(rawLimit);
  const skip = rawSkip === null ? 0 : Number(rawSkip);

  if (
    !Number.isSafeInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE ||
    !Number.isSafeInteger(skip) || skip < 0 || skip > MAX_OFFSET_SKIP
  ) {
    return null;
  }

  return { limit, skip };
}
