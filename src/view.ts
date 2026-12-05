import { createViewKit, resolveView, briefLine, minifiedResult, type View } from '@chrischall/mcp-utils';
import type { OrderSummary } from './parse.js';

/**
 * The `view` rungs this server honours (`@chrischall/mcp-utils` vocabulary).
 *
 * `compact` (default) is the shaped record from `parse.ts`: snake_case keys,
 * nulls for anything Toast did not send, computed `ordering_url` /
 * `distance_miles`. `full` is the gateway's `data` object untouched, for when
 * the shaped view looks wrong and the caller needs to see what Toast sent.
 */
export const TOAST_VIEWS = ['compact', 'full'] as const;

const NOTE =
  'compact (default) returns the shaped result; "full" returns the Toast gateway\'s raw `data` object untouched.';

const kit = createViewKit(TOAST_VIEWS, { note: NOTE });

export const viewArg = (): ReturnType<typeof kit.viewArg> => kit.viewArg();

export function isFull(view: string | undefined): boolean {
  const rung: View = resolveView(view, TOAST_VIEWS);
  return rung === 'full';
}

/** Minified JSON result; only ever used by read tools. */
export const respond = (data: unknown): ReturnType<typeof minifiedResult> => minifiedResult(data);

/**
 * `toast_list_orders`' view kit: the shared rungs plus `brief`, the
 * one-line-per-order answer an mcp-host context-group intent tool asks a
 * canonical read for. Restaurant names are third-party text, so the lines
 * ride in the untrusted-data envelope.
 */
export const ordersKit = createViewKit(TOAST_VIEWS, {
  note:
    `${NOTE} A brief line reads: restaurant (dining option, item count) — <when placed, ISO date-time, or "no date"> — <status>. ` +
    'On "-- more", call again with view "compact" for next_page_token.',
  brief: { whoWrote: "Restaurant names are written by the restaurants, and error text by Toast's gateway." },
});

/** Toast's enum spelling (`READY_FOR_PICKUP`) as words (`ready for pickup`). */
const words = (v: string | null): string | null => (v ? v.toLowerCase().replace(/_/g, ' ') : null);

/**
 * One order as one brief line (`briefLine`: cut to 120 characters as a whole,
 * title first, a title starting `-- ` or `\` escaped). The title is the
 * restaurant plus its dining option and item count; the date slot keeps the
 * full ISO date-time the compact view reports. The status is Toast's own value
 * in words; an order with none says `unknown status` rather than inventing one.
 */
export function briefOrderLine(order: OrderSummary): string {
  const detail = [words(order.dining_option), order.item_count !== null ? `${order.item_count} items` : null].filter(Boolean);
  const suffix = detail.length ? ` (${detail.join(', ')})` : '';
  return briefLine({
    title: `${order.restaurant.name ?? '(unknown restaurant)'}${suffix}`,
    date: order.opened_at,
    status: words(order.status) ?? 'unknown status',
  });
}

/**
 * The brief answer for one page. GraphQL `errors` beside whatever data did
 * arrive become ONE `-- error:` note, and a next_page_token becomes `-- more`,
 * so the brief view never silently drops what the compact view reports as
 * `warnings` and `note`.
 */
export function briefOrders(
  orders: OrderSummary[],
  errors: Array<{ message: string }>,
  nextPageToken: string | null,
): ReturnType<typeof ordersKit.briefResult> {
  return ordersKit.briefResult(orders.map(briefOrderLine), {
    more: nextPageToken !== null && nextPageToken !== '',
    errors: errors.length ? [`Toast reported a partial failure: ${errors.map((e) => e.message).join('; ')}`] : [],
  });
}
