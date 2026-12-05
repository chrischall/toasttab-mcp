import { describe, expect, it } from 'vitest';
import { annotationProblems } from '@chrischall/mcp-utils/test';
import { servedTools } from './roster.js';

describe('tool annotations', () => {
  it('registers the full surface', async () => {
    expect((await servedTools()).map((t) => t.name).sort()).toEqual([
      'toast_find_restaurants',
      'toast_get_loyalty',
      'toast_get_menu',
      'toast_get_order',
      'toast_get_wallet',
      'toast_graphql',
      'toast_healthcheck',
      'toast_list_orders',
      'toast_resolve_restaurant',
    ]);
  });

  it('follows the fleet annotation rules', async () => {
    expect(annotationProblems(await servedTools())).toEqual([]);
  });

  it('is read-only throughout (this server has no writes)', async () => {
    for (const t of await servedTools()) expect(t.annotations?.readOnlyHint, t.name).toBe(true);
  });
});
