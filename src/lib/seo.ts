import type { City, Listing } from './data';
import { medianOf } from './guides';
import {
  formatMoney,
  formatMonthlyRange,
  lowestMonthlyAmounts,
  parsePriceNote,
  priceLines,
  type CoverKind,
} from './prices';

/** City pages Google already shows. Snippets name the computed monthly price. */
const PRICE_LED_CITIES = new Set([
  'miami-fl',
  'atlanta-ga',
  'melbourne-palm-bay-fl',
  'orlando-fl',
  'dallas-fort-worth-tx',
  'austin-tx',
  'charlotte-nc',
]);

const TITLE_LIMIT = 60;
const DESCRIPTION_MIN = 140;
const DESCRIPTION_LIMIT = 155;

export function boatCount(listings: Listing[]): number {
  return listings.filter((listing) => listing.vehicles.includes('boat')).length;
}

interface PriceFacts {
  count: number;
  priced: number;
  lowest: number[];
  median: number | null;
  marina: number[];
  nonMarina: number[];
  rvLots: { amount: number; cover: CoverKind | null }[];
}

function isMarinaTransient(listing: Listing): boolean {
  const note = listing.price_notes ?? '';
  return /monthly transient/i.test(note) && /dry storage/i.test(note);
}

function priceFacts(listings: Listing[]): PriceFacts {
  const marina: number[] = [];
  const nonMarina: number[] = [];
  const rvLots: PriceFacts['rvLots'] = [];
  for (const listing of listings) {
    const monthly = parsePriceNote(listing.price_notes).monthly;
    if (!monthly.length) continue;
    const amount = Math.min(...monthly);
    if (isMarinaTransient(listing)) {
      marina.push(amount);
      continue;
    }
    nonMarina.push(amount);
    if (!listing.vehicles.includes('rv')) continue;
    const line = priceLines(listing).find((item) => item.unit === 'mo' && item.amount === amount);
    rvLots.push({ amount, cover: line?.cover ?? null });
  }
  rvLots.sort((a, b) => a.amount - b.amount || String(a.cover).localeCompare(String(b.cover)));
  const series = lowestMonthlyAmounts(listings.map((listing) => listing.price_notes));
  return {
    count: listings.length,
    priced: series.length,
    lowest: series,
    median: series.length ? medianOf(series) : null,
    marina,
    nonMarina,
    rvLots,
  };
}

/**
 * County marina dry-storage transient rates sit in the same median as RV lots.
 * When dropping them changes the median, that figure is not a typical RV rate.
 */
function marinaSkewsMedian(facts: PriceFacts): boolean {
  if (!facts.marina.length || facts.median == null) return false;
  if (!facts.nonMarina.length) return true;
  return medianOf(facts.nonMarina) !== facts.median;
}

function storageHead(listings: Listing[]): string {
  return boatCount(listings) ? 'RV & Boat Storage' : 'RV Storage';
}

function firstWithin(limit: number, options: string[]): string {
  return options.find((option) => option.length <= limit) ?? options[options.length - 1];
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function perMonth(amount: number, cover: CoverKind | null): string {
  const kind = cover === 'covered' || cover === 'open' || cover === 'enclosed' ? ` ${cover}` : '';
  return `${formatMoney(amount)} per month${kind}`;
}

function sameAmount(values: number[]): boolean {
  return values.every((value) => value === values[0]);
}

export function cityTitle(city: Pick<City, 'id' | 'city' | 'state_code' | 'listings'>): string {
  if (PRICE_LED_CITIES.has(city.id)) {
    const led = priceLedTitle(city);
    if (led) return led;
  }
  const boats = boatCount(city.listings);
  const count = city.listings.length;
  const places = count === 1 ? '1 Location' : `${count} Locations`;
  const priced = boats
    ? `RV & Boat Storage in ${city.city}, ${city.state_code}: Prices for ${places}`
    : `RV Storage in ${city.city}, ${city.state_code}: Prices for ${places}`;
  if (priced.length <= TITLE_LIMIT) return priced;
  const named = boats
    ? `RV & Boat Storage in ${city.city}, ${city.state_code}`
    : `RV Storage in ${city.city}, ${city.state_code}`;
  if (named.length <= TITLE_LIMIT) return named;
  return boats
    ? `Boat & RV Storage, ${city.city}, ${city.state_code}`
    : `RV Storage, ${city.city}, ${city.state_code}`;
}

function monthlyRange(facts: PriceFacts): string {
  return formatMonthlyRange(Math.min(...facts.lowest), Math.max(...facts.lowest));
}

function priceLedTitle(city: Pick<City, 'city' | 'state_code' | 'listings'>): string | null {
  const facts = priceFacts(city.listings);
  if (!facts.lowest.length) return null;
  const head = storageHead(city.listings);
  const range = monthlyRange(facts);
  const from = `from ${formatMoney(Math.min(...facts.lowest))}/mo`;
  return firstWithin(TITLE_LIMIT, [
    `${head} in ${city.city}, ${city.state_code}: ${range}`,
    `${head} in ${city.city}, ${city.state_code}: ${from}`,
    `${head} in ${city.city}: ${range}`,
    `${head} in ${city.city}: ${from}`,
    `${city.city}, ${city.state_code} ${head}: ${from}`,
  ]);
}

function compareLabels(listings: Listing[]): string[] {
  const labels: string[] = [];
  if (listings.some((listing) => listing.storage_types.includes('covered'))) labels.push('covered');
  if (listings.some((listing) => listing.storage_types.includes('enclosed'))) labels.push('enclosed');
  if (listings.some((listing) => listing.storage_types.includes('open'))) labels.push('open');
  if (listings.some((listing) => listing.power_hookups === true)) labels.push('power hookups');
  return labels;
}

function clickLead(city: Pick<City, 'city' | 'state_code'>, listings: Listing[]): string {
  const count = listings.length;
  const boats = boatCount(listings);
  const place = `${city.city}, ${city.state_code}`;
  const locations = count === 1 ? 'location' : 'locations';
  if (boats === 0) return `Compare ${count} RV storage ${locations} in ${place}.`;
  if (boats === count) return `Compare ${count} RV and boat storage ${locations} in ${place}.`;
  const boatLine = boats === 1 ? '1 lists boat storage.' : `${boats} list boat storage.`;
  return `Compare ${count} RV storage ${locations} in ${place}. ${boatLine}`;
}

function pickClickDescription(options: string[]): string {
  const unique = [...new Set(options)];
  const band = unique.filter((option) => option.length >= DESCRIPTION_MIN && option.length <= DESCRIPTION_LIMIT);
  const pool = band.length ? band : unique.filter((option) => option.length <= DESCRIPTION_LIMIT);
  const choices = pool.length ? pool : unique;
  return choices.sort(
    (a, b) => Math.abs(a.length - 148) - Math.abs(b.length - 148) || a.length - b.length,
  )[0];
}

function clickDescription(
  city: Pick<City, 'city' | 'state_code'>,
  listings: Listing[],
  facts: PriceFacts,
): string {
  const lead = clickLead(city, listings);
  const range = monthlyRange(facts);
  const labels = joinList(compareLabels(listings));
  const prices = [`Published prices run ${range}.`, `Prices run ${range}.`, `Prices ${range}.`];
  const sees = labels
    ? [
        `Compare ${labels} from each facility page.`,
        `See ${labels} from facility pages.`,
        `See ${labels} on each facility page.`,
        `See ${labels}.`,
      ]
    : ['Each price is copied from the facility page.', 'Prices come from facility pages.'];
  const options: string[] = [];
  for (const price of prices) {
    for (const see of sees) options.push(`${lead} ${price} ${see}`);
  }
  return pickClickDescription(options);
}

export function placeDescription(place: string, listings: Listing[]): string {
  const count = listings.length;
  const boats = boatCount(listings);
  const monthly = lowestMonthlyAmounts(listings.map((listing) => listing.price_notes));
  const median = monthly.length ? medianOf(monthly) : null;
  const locations = count === 1 ? '1 location' : `${count} locations`;
  const boatLine =
    boats === 0
      ? 'None of these sources list boat storage.'
      : boats === 1
        ? '1 location lists boat storage.'
        : `${boats} locations list boat storage.`;
  const priceLine =
    median == null
      ? 'No monthly price is published.'
      : `The median of the lowest published monthly price is ${formatMoney(median)}.`;
  return `${locations} in ${place}. ${boatLine} ${priceLine} A price is shown only when the facility printed it.`;
}

export function cityPageDescription(city: Pick<City, 'id' | 'city' | 'state_code' | 'listings'>): string {
  const plain = placeDescription(`${city.city}, ${city.state_code}`, city.listings);
  if (!PRICE_LED_CITIES.has(city.id)) return plain;
  const facts = priceFacts(city.listings);
  if (!facts.lowest.length) return plain;
  return clickDescription(city, city.listings, facts);
}

function coverSentence(listings: Listing[]): string | null {
  const covered = listings.filter((listing) => listing.storage_types.includes('covered')).length;
  const open = listings.filter((listing) => listing.storage_types.includes('open')).length;
  const both = listings.filter(
    (listing) => listing.storage_types.includes('covered') && listing.storage_types.includes('open'),
  ).length;
  const parts: string[] = [];
  if (covered) parts.push(covered === 1 ? '1 lists covered storage' : `${covered} list covered storage`);
  if (open) parts.push(open === 1 ? '1 lists open storage' : `${open} list open storage`);
  if (!parts.length) return null;
  let sentence = `${parts[0].charAt(0).toUpperCase()}${parts[0].slice(1)}`;
  if (parts[1]) sentence += ` and ${parts[1]}`;
  if (both > 0) {
    sentence += both === 1 ? ', including 1 that lists both' : `, including ${both} that list both`;
  }
  return `${sentence}.`;
}

function uniformPricedCover(listings: Listing[]): string | null {
  const priced = listings.filter((listing) => parsePriceNote(listing.price_notes).monthly.length);
  if (!priced.length) return null;
  const kinds = new Set(priced.map((listing) => (listing.storage_types.length === 1 ? listing.storage_types[0] : 'mixed')));
  if (kinds.size !== 1) return null;
  const kind = [...kinds][0];
  if (kind === 'open') return 'Those monthly prices are on open storage.';
  if (kind === 'covered') return 'Those monthly prices are on covered storage.';
  return null;
}

function marinaSentence(facts: PriceFacts): string {
  const count = facts.marina.length;
  const lead = count === 1 ? '1 of those' : `${count} of those ${facts.priced}`;
  const noun = count === 1 ? 'is a marina dry-storage transient rate' : 'are marina dry-storage transient rates';
  if (sameAmount(facts.marina)) {
    return `${lead} ${noun} of ${formatMoney(facts.marina[0])} per month.`;
  }
  return `${lead} ${noun} (${joinList(facts.marina.map((amount) => formatMoney(amount)))} per month).`;
}

function rvLotSentence(facts: PriceFacts): string | null {
  if (!facts.rvLots.length) return null;
  const prices = joinList(facts.rvLots.map((lot) => perMonth(lot.amount, lot.cover)));
  if (facts.rvLots.length === 1) return `The 1 that lists an RV has a lowest monthly price of ${prices}.`;
  return `The ${facts.rvLots.length} that list an RV have lowest monthly prices of ${prices}.`;
}

export function cityPriceIntro(city: Pick<City, 'id' | 'city' | 'listings'>): string | null {
  if (!PRICE_LED_CITIES.has(city.id)) return null;
  const facts = priceFacts(city.listings);
  if (facts.median == null) return null;
  const listed = facts.count === 1 ? '1 facility is listed' : `${facts.count} facilities are listed`;
  const priced = facts.priced === 1 ? '1 publishes a monthly price' : `${facts.priced} publish a monthly price`;
  const sentences = [
    `${listed} in ${city.city}.`,
    `${priced}. The median of those lowest monthly prices is ${formatMoney(facts.median)}.`,
  ];
  if (marinaSkewsMedian(facts)) {
    sentences.push(marinaSentence(facts));
    const rvLots = rvLotSentence(facts);
    if (rvLots) sentences.push(rvLots);
  } else {
    const uniform = uniformPricedCover(city.listings);
    if (uniform) sentences.push(uniform);
  }
  const cover = coverSentence(city.listings);
  if (cover) sentences.push(cover);
  sentences.push('A price is shown only when the facility printed it.');
  return sentences.join(' ');
}
