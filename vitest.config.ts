import { defineFleetConfig } from '@chrischall/mcp-utils/test/vitest';

// The fleet preset excludes .claude/** (agent worktrees), node_modules and dist.
export default defineFleetConfig({
  test: { coverage: { provider: 'v8', reporter: ['text', 'html'] } },
});
