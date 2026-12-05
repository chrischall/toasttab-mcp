import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineServerBootSuite } from '@chrischall/mcp-utils/test';

defineServerBootSuite({
  root: join(import.meta.dirname, '..'),
  bin: 'dist/bundle.js',
  minTools: 9,
  mustInclude: ['toast_list_orders', 'toast_get_menu', 'toast_healthcheck'],
  blankEnv: ['TOAST_WS_PORT'],
  // Boot loads (or mints) the bridge identity: keep it out of the real home.
  env: { FETCHPROXY_IDENTITY_DIR: mkdtempSync(join(tmpdir(), 'toast-boot-identity-')) },
});
