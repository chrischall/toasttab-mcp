// The bridge port: unset means unset, so @fetchproxy/server applies its own
// `FETCHPROXY_WS_PORT ?? 37149` default. Hard-coding 37149 here would silently
// defeat the fleet-wide FETCHPROXY_WS_PORT override.
import { describe, expect, it, vi } from 'vitest';

const create = vi.fn((_opts: Record<string, unknown>) => ({}));
vi.mock('@chrischall/mcp-utils/fetchproxy', async (orig) => ({
  ...(await orig<object>()),
  createFetchproxyTransport: (opts: Record<string, unknown>) => create(opts),
}));

const { FetchproxyTransport } = await import('../src/transport-fetchproxy.js');

describe('FetchproxyTransport port', () => {
  it('forwards no port when TOAST_WS_PORT is unset', () => {
    new FetchproxyTransport({ version: '0.0.0' });
    expect(create.mock.calls.at(-1)![0].port).toBeUndefined();
  });

  it('forwards an explicit port', () => {
    new FetchproxyTransport({ port: 40000, version: '0.0.0' });
    expect(create.mock.calls.at(-1)![0].port).toBe(40000);
  });
});
