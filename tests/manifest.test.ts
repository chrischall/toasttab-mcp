import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkManifestRoster, checkPackaging, checkReleaseFiles } from '@chrischall/mcp-utils/test';
import { servedTools } from './roster.js';

const ROOT = join(import.meta.dirname, '..');
const readJson = (p: string) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
// TOAST_WS_PORT (src/index.ts) plus the two @fetchproxy/server reads a hosted
// child needs. FETCHPROXY_WS_PORT is honoured too (when TOAST_WS_PORT is
// unset) but is the fleet-wide override, not this server's to declare.
const ENV_KEYS = ['FETCHPROXY_IDENTITY_DIR', 'FETCHPROXY_WS_HOST', 'TOAST_WS_PORT'];

describe('distribution manifests', () => {
  it('manifest tools[] is exactly the served roster', async () => {
    expect(checkManifestRoster({ root: ROOT, registered: await servedTools() })).toEqual([]);
  });

  it('meets the publish-time packaging invariants', () => {
    expect(checkPackaging({ root: ROOT })).toEqual([]);
  });

  it('every versioned manifest agrees with package.json and is registered with release-please', () => {
    expect(checkReleaseFiles({ root: ROOT, versionFiles: ['src/version.ts'] })).toEqual([]);
  });

  it('manifest and server.json declare every honoured env key, all optional', () => {
    const manifest = readJson('manifest.json');
    expect(Object.keys(manifest.server.mcp_config.env).sort()).toEqual(ENV_KEYS);
    for (const v of Object.values(manifest.user_config as Record<string, { required: boolean }>)) expect(v.required).toBe(false);
    const vars = readJson('server.json').packages[0].environmentVariables as { name: string; isRequired: boolean }[];
    expect(vars.map((v) => v.name).sort()).toEqual(ENV_KEYS);
    expect(vars.every((v) => !v.isRequired)).toBe(true);
  });
});
