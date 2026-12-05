// The REAL registered surface (full tools/list: annotations, inputSchema,
// _meta), so the meta-tests read what a host sees rather than a hand-kept list.
import { listRegisteredTools, type ListedTool } from '@chrischall/mcp-utils/test';
import type { ToastClient } from '../src/client.js';
import type { ToastTransport } from '../src/transport.js';
import { registerRestaurantTools } from '../src/tools/restaurants.js';
import { registerMenuTools } from '../src/tools/menus.js';
import { registerGraphqlTools } from '../src/tools/graphql.js';
import { registerAccountTools } from '../src/tools/account.js';
import { registerHealthcheckTools } from '../src/tools/healthcheck.js';

export function servedTools(): Promise<ListedTool[]> {
  const client = {} as ToastClient;
  const transport = { runProbe: async () => undefined, bridgeStatus: () => undefined } as unknown as ToastTransport;
  return listRegisteredTools([
    (s) => registerRestaurantTools(s, client),
    (s) => registerMenuTools(s, client),
    (s) => registerGraphqlTools(s, client),
    (s) => registerAccountTools(s, client),
    (s) => registerHealthcheckTools(s, client, transport),
  ]);
}
