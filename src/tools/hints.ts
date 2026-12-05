/**
 * Context-group hints, published on each tool as `_meta.mint` (the mcp-host
 * context-groups contract, `@chrischall/mcp-utils/mint`). Inert data: a host
 * that does not read them sees an extra `_meta` key and nothing else.
 *
 * Every tool here is in the `food` group. No tool names a `subject` — the
 * server reads ONE signed-in toast.app account and has no listable set of
 * people or places to fan out over — and none names `when`, because Toast
 * pages its order history by token rather than by date range.
 */
import { mintMeta } from '@chrischall/mcp-utils/mint';

/** `_meta` for a Toast tool. */
export const foodMeta = mintMeta('food');
