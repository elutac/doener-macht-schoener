/**
 * Shops, ratings, photos and cities are never removed from the database, they only
 * get a `deletedAt`. Every query that shows or counts them needs one of these filters.
 *
 * Deleting a shop or rating does not mark what hangs off it, so restoring brings back
 * exactly what was there. That is why ratings and photos also depend on their parents.
 */
export const LIVE = { deletedAt: null };

/** Ratings queried on their own. Below a live shop, `LIVE` is enough. */
export const LIVE_RATING = { deletedAt: null, shop: { deletedAt: null } };

/** Photos of a live shop, without those of deleted ratings. */
export const LIVE_PHOTO = {
  deletedAt: null,
  shop: { deletedAt: null },
  OR: [{ ratingId: null }, { rating: { deletedAt: null } }],
};
