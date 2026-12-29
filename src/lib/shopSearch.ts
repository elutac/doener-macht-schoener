interface Searchable {
  name: string;
  address: string;
  place: string;
}

/** Lower case without accents, so "doner" finds "Döner" and "strasse" finds "Straße". */
function fold(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ı/g, "i").replace(/ß/g, "ss");
}

/** Shops that contain every word of the query in their name, address or place. */
export function searchShops<T extends Searchable>(shops: T[], query: string): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return shops;
  return shops.filter((s) => {
    const text = fold(`${s.name} ${s.address} ${s.place}`);
    return words.every((w) => text.includes(w));
  });
}
