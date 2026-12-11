import { describe, expect, it } from 'vitest';
import { extractApiList, extractApiPage } from '../../../mobile/src/lib/apiResponse';

describe('extractApiList', () => {
  const rows = [{ id: 1 }, { id: 2 }];

  it('accepts a legacy array response', () => {
    expect(extractApiList(rows)).toEqual(rows);
  });

  it('unwraps an API envelope containing an array', () => {
    expect(extractApiList({ success: true, data: rows })).toEqual(rows);
  });

  it('reads the current paginated items contract inside the API envelope', () => {
    expect(extractApiList({ success: true, data: { items: rows, nextCursor: null } })).toEqual(rows);
    expect(extractApiPage({ success: true, data: { items: rows, nextCursor: '42' } })).toEqual({
      items: rows,
      nextCursor: '42',
    });
  });

  it('accepts named task/client lists and treats malformed payloads as empty', () => {
    expect(extractApiList({ data: { tasks: rows } })).toEqual(rows);
    expect(extractApiList({ data: { clients: rows } })).toEqual(rows);
    expect(extractApiList({ success: true, data: { items: {} } })).toEqual([]);
    expect(extractApiList(null)).toEqual([]);
  });
});
