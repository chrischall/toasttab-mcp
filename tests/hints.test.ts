import { describe, expect, it } from 'vitest';
import { expectMintHintContract, mintHintReport } from '@chrischall/mcp-utils/test';
import { servedTools } from './roster.js';

/**
 * Context-group hints (`_meta.mint`, the mcp-host context-groups contract),
 * read off `tools/list`. The kit checks the contract's rules; the intent
 * table below is this server's decision.
 */
const EXPECTED_BY_INTENT = {
  lookup: [
    'toast_find_restaurants',
    'toast_resolve_restaurant',
    'toast_get_menu',
    'toast_get_order',
    'toast_get_loyalty',
    'toast_get_wallet',
  ],
  other: ['toast_graphql'],
  'whats-new': ['toast_list_orders'],
};

describe('_meta.mint on tools/list', () => {
  it('meets the host contract: domain food on every tool but the healthcheck', async () => {
    expectMintHintContract(await servedTools(), { prefix: 'toast', domain: 'food' });
  });

  it('declares the intended intent on every tool', async () => {
    const { byIntent } = mintHintReport(await servedTools(), { prefix: 'toast' });
    const sorted = (r: Record<string, string[]>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, [...v].sort()]).sort());
    expect(sorted(byIntent)).toEqual(sorted(EXPECTED_BY_INTENT));
  });

  it('marks only the order history canonical (whats-new)', async () => {
    expect(mintHintReport(await servedTools(), { prefix: 'toast' }).canonical).toEqual(['toast_list_orders']);
  });

  it('the order history names no subject (one signed-in account) and no range (Toast pages by token)', async () => {
    const orders = (await servedTools()).find((t) => t.name === 'toast_list_orders')!;
    expect(orders._meta?.mint).toEqual({
      domain: 'food',
      intent: 'whats-new',
      canonical: true,
      aliases: ['takeout', 'my order', 'food order', 'pickup', 'delivery', 'toast'],
    });
  });

  it('a canonical read offers view "brief"', async () => {
    for (const t of (await servedTools()).filter((x) => (x._meta?.mint as { canonical?: boolean } | undefined)?.canonical === true)) {
      const view = t.inputSchema?.properties?.view as { enum?: string[] } | undefined;
      expect(view?.enum, t.name).toContain('brief');
    }
  });
});
