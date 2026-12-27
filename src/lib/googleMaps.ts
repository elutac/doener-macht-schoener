/** "name, address" without repeating the name; just the name when there is no address. */
export function googleMapsSearchText(shop: { name: string; address?: string | null }): string {
  const name = shop.name.trim();
  const address = shop.address?.trim();
  if (!address) return name;
  return address.toLowerCase().includes(name.toLowerCase()) ? address : `${name}, ${address}`;
}

/**
 * Link to a shop's Google Maps entry. Shops come from OpenStreetMap and have no
 * Google Place ID, so we search for "name, address": that usually lands right on
 * the listing (reviews, photos, opening hours). Coordinates alone would only show
 * a pin, so they are the fallback when there is no address. The URL needs no API
 * key and opens the Maps app on phones that have it.
 */
export function googleMapsUrl(shop: { name: string; address?: string | null; lat: number; lng: number }): string {
  const text = googleMapsSearchText(shop);
  const query = shop.address?.trim() ? text : `${text} ${shop.lat},${shop.lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
