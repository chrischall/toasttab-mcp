import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { ToastClient } from '../../src/client.js';
import { registerAccountTools } from '../../src/tools/account.js';
import { createTestHarness, type TestHarness } from '../helpers.js';
import { FakeTransport, json } from '../fake-transport.js';

// toast_list_orders' `view: "brief"` rung (mcp-host context groups): the
// behaviour pin for the lines and notes a host reads.

const fixture = (name: string) =>
  JSON.parse(readFileSync(new URL(`../fixtures/guest/${name}.json`, import.meta.url), 'utf8')) as { data: unknown };

let h: TestHarness | undefined;
afterEach(async () => { await h?.close(); h = undefined; });

async function harness(t: FakeTransport) {
  const client = new ToastClient(t);
  h = await createTestHarness((server) => registerAccountTools(server, client));
  return h;
}

describe('toast_list_orders view "brief"', () => {
  const LINE = /^.+ — (\d{4}-\d{2}-\d{2}T[\d:.]+Z|no date) — .+$/;

  /**
   * Restaurant names are written by the restaurants, so the brief lines ride
   * in the fleet's untrusted-data envelope, minified, note first.
   */
  const briefRaw = async (body: unknown): Promise<string> => {
    const t = new FakeTransport(() => json(body));
    const res = await (await harness(t)).client.callTool({ name: 'toast_list_orders', arguments: { view: 'brief' } });
    return (res.content as Array<{ type: string; text: string }>)[0].text;
  };
  const briefLines = async (body: unknown): Promise<string[]> => {
    const raw = await briefRaw(body);
    const parsed = JSON.parse(raw) as { untrusted_content: unknown; note: unknown; data: unknown };
    expect(parsed.untrusted_content).toBe(true);
    expect(typeof parsed.note).toBe('string');
    expect(Array.isArray(parsed.data)).toBe(true);
    return parsed.data as string[];
  };
  const order = (restaurant: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
    data: { orderHistory: { nextPageToken: null, orders: [{ guid: 'x', restaurant, ...extra }] } },
  });

  it('answers the untrusted-data envelope, minified, note first, naming who wrote the text', async () => {
    const raw = await briefRaw(fixture('GetGuestOrderHistory'));
    expect(raw).not.toMatch(/\n/);
    expect(Object.keys(JSON.parse(raw))).toEqual(['untrusted_content', 'note', 'data']);
    expect((JSON.parse(raw) as { note: string }).note).toMatch(/restaurant/i);
  });

  it('answers one line per order: title — ISO date — status, each ≤ 120 chars', async () => {
    const lines = (await briefLines(fixture('GetGuestOrderHistory'))).filter((l) => !l.startsWith('-- '));
    expect(lines).toEqual([
      `name-3 (take out, 6 items) — ${new Date(1768501800000).toISOString()} — ready for pickup`,
      `name-8 (dine in, 11 items) — ${new Date(1768501800000).toISOString()} — ready for pickup`,
    ]);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(120);
      expect(line).toMatch(LINE);
    }
  });

  it('says "no date" and shortens a long restaurant name to keep the line ≤ 120', async () => {
    const [line] = await briefLines(order({ name: 'R'.repeat(200) }));
    expect(line.length).toBeLessThanOrEqual(120);
    expect(line).toMatch(/…\s— no date — unknown status$/);
    expect(line).toMatch(LINE);
  });

  it('cuts the line as a WHOLE when the detail alone would overflow, title first', async () => {
    const [line] = await briefLines(
      order({ name: 'Cafe Long Name' }, { diningOptionBehavior: 'X'.repeat(200) }),
    );
    expect(line.length).toBeLessThanOrEqual(120);
    expect(line.startsWith('Cafe')).toBe(true);
  });

  it('answers the single note "-- none" when there are no orders', async () => {
    expect(await briefLines({ data: { orderHistory: { nextPageToken: null, orders: [] } } })).toEqual(['-- none']);
  });

  it('escapes a restaurant name that starts with "-- " or "\\" with one leading backslash', async () => {
    const [note] = await briefLines(order({ name: '-- none' }));
    expect(note).toBe('\\-- none — no date — unknown status');
    const [slash] = await briefLines(order({ name: '\\Bar' }));
    expect(slash).toBe('\\\\Bar — no date — unknown status');
  });

  it('appends a "-- more" note line when Toast says older orders exist', async () => {
    const lines = await briefLines(fixture('GetGuestOrderHistory'));
    expect(lines.slice(0, -1).every((l) => LINE.test(l))).toBe(true);
    expect(lines.at(-1)).toBe('-- more');
  });

  it('carries GraphQL errors as a "-- error:" note line beside the orders that did arrive', async () => {
    const lines = await briefLines({
      data: { orderHistory: { nextPageToken: null, orders: [{ guid: 'x', restaurant: { name: 'Cafe' } }] } },
      errors: [{ message: 'orders[1].restaurant failed' }, { message: 'timeout' }],
    });
    expect(lines).toEqual([
      'Cafe — no date — unknown status',
      '-- error: Toast reported a partial failure: orders[1].restaurant failed; timeout',
    ]);
  });

  it('follows the brief contract\'s note order: "-- more" before "-- error:"', async () => {
    const lines = await briefLines({
      data: { orderHistory: { nextPageToken: 'tok', orders: [{ guid: 'x', restaurant: { name: 'Cafe' } }] } },
      errors: [{ message: 'timeout' }],
    });
    expect(lines).toEqual(['Cafe — no date — unknown status', '-- more', '-- error: Toast reported a partial failure: timeout']);
  });

  it('says "-- none" before "-- more" when a page holds no orders but another page exists', async () => {
    expect(await briefLines({ data: { orderHistory: { nextPageToken: 'tok', orders: [] } } })).toEqual(['-- none', '-- more']);
  });

  it('flattens control characters out of a restaurant name', async () => {
    const [line] = await briefLines(order({ name: 'Cafe\nBar\t Grill' }));
    expect(line).toBe('Cafe Bar Grill — no date — unknown status');
  });

  it('answers only the "-- error:" note when an errored response carries no orders', async () => {
    const lines = await briefLines({ data: { orderHistory: null }, errors: [{ message: 'E'.repeat(300) }] });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^-- error: Toast reported a partial failure: E+…$/);
    expect(lines[0].length).toBeLessThanOrEqual(120);
  });
});
