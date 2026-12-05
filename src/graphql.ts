// GraphQL documents for Toast's online-ordering gateway, plus the read-only
// guard `toast_graphql` relies on.
//
// Provenance — read this before adding a field. `nearbyRestaurants` and
// `menusV3` were first taken from a public third-party collector
// (github.com/tylerherman19/Coffee, PR #10); every selection below was then
// run live from this repo on 2026-10-24 through a bridged order.toasttab.com
// tab and answered as written. `restaurantV2ByShortUrl` is the operation the
// ordering page's own server-rendered Apollo state names. Introspection is
// disabled on the gateway, so a field outside these selections is still a
// guess, and a guessed field fails the WHOLE query with a validation error —
// extend a selection only after `toast_graphql` has shown the field exists.
//
// Arguments are inlined as literals rather than passed as `$variables` because
// a variable needs its input TYPE name, which introspection would have told us.
// Inlining is safe: strings go through JSON.stringify (GraphQL string escapes
// are a superset-compatible subset of JSON's), numbers are checked finite, and
// enums come from a closed list.
import { GraphqlDocumentError, inspectGraphqlDocument, type GraphqlOperation } from '@chrischall/mcp-utils/graphql';

/** Dining options the restaurant directory accepts. Both verified live; DELIVERY returns a subset. */
export const DINING_OPTIONS = ['TAKE_OUT', 'DELIVERY'] as const;
export type DiningOption = (typeof DINING_OPTIONS)[number];

/**
 * Menu visibilities. `ONLINE` is what menusV3 answers with no `visibility`
 * argument (the online-ordering menu); `POS` is the register's full menu,
 * often several times larger.
 */
export type MenuVisibility = 'ONLINE' | 'POS';

export function gqlString(value: string): string {
  return JSON.stringify(value);
}

export function gqlNumber(value: number): string {
  if (!Number.isFinite(value)) throw new Error(`Not a finite number: ${value}`);
  return String(value);
}

export interface NearbyRestaurantsArgs {
  latitude: number;
  longitude: number;
  radiusMiles: number;
  diningOption: DiningOption;
  /** ISO-8601 instant the order would be fulfilled at. */
  fulfillmentDateTime: string;
}

export const RESTAURANT_SELECTION =
  'guid name shortUrl location{address1 city state latitude longitude}';

export function nearbyRestaurantsQuery(args: NearbyRestaurantsArgs): string {
  if (!DINING_OPTIONS.includes(args.diningOption)) {
    throw new Error(`Unknown dining option: ${String(args.diningOption)}`);
  }
  return (
    `{nearbyRestaurants(input:{diningOption:${args.diningOption},` +
    `fulfillmentDateTime:${gqlString(args.fulfillmentDateTime)},` +
    `latitude:${gqlNumber(args.latitude)},longitude:${gqlNumber(args.longitude)},` +
    `radius:${gqlNumber(args.radiusMiles)}}){${RESTAURANT_SELECTION}}}`
  );
}

/**
 * Look a restaurant up by its shortUrl slug. The field returns a union
 * (`RestaurantOrError`): a known slug is a `Restaurant`, an unknown one a
 * `GeneralError` with no further fields.
 */
export function restaurantByShortUrlQuery(shortUrl: string): string {
  return `{restaurantV2ByShortUrl(shortUrl:${gqlString(shortUrl)}){__typename ... on Restaurant{guid name shortUrl}}}`;
}

export const MENU_ITEM_SELECTION = 'guid name description price prices outOfStock';

export function menusQuery(restaurantGuid: string, visibility: MenuVisibility): string {
  // ONLINE is expressed by omitting the argument, exactly as observed; the
  // literal ONLINE enum value has not been seen.
  const clause = visibility === 'POS' ? ',visibility:POS' : '';
  return (
    `{menusV3(input:{restaurantGuid:${gqlString(restaurantGuid)}${clause}}){__typename ` +
    `... on MenusResponse{menus{name groups{name items{${MENU_ITEM_SELECTION}}}}}}}`
  );
}

/** The cheapest document the gateway can answer: used by the healthcheck. */
export const TYPENAME_QUERY = '{__typename}';

/**
 * Throw unless `document` contains only queries (and fragments).
 *
 * `toast_graphql` sends whatever document it is given through the user's
 * signed-in browser, so a mutation there would act on their account. The
 * document is read by mcp-utils' `inspectGraphqlDocument`, a real tokenizer
 * (comments, strings and block strings can never hide or fake an operation
 * keyword) that fails closed on anything it cannot parse. A field merely NAMED
 * "mutation" is a selection, not an operation, and is not affected.
 */
export function assertReadOnlyDocument(document: string): void {
  let operations: GraphqlOperation[];
  try {
    ({ operations } = inspectGraphqlDocument(document));
  } catch (e) {
    if (!(e instanceof GraphqlDocumentError)) throw e;
    throw new Error(`Malformed GraphQL document: ${e.message}`, { cause: e });
  }
  const write = operations.find((op) => op.kind !== 'query');
  if (write) {
    throw new Error(
      `toast_graphql is read-only: this document contains a ${write.kind}. ` +
        'It would run as you in your signed-in browser, so it is refused.',
    );
  }
  if (operations.length === 0) throw new Error('No GraphQL operation found in document.');
}
