import type { City, Listing } from './data';
import { medianOf } from './guides';
import {
  formatMoney,
  lowestMonthlyAmounts,
  parsePriceNote,
  priceLines,
  type CoverKind,
} from './prices';

const TITLE_LIMIT = 90;
const DESCRIPTION_LIMIT = 220;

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
  const head = storageHead(city.listings);
  return firstWithin(TITLE_LIMIT, [
    `${head} in ${city.city}, ${city.state_code}: Prices & Covered Options`,
    `${head} in ${city.city}, ${city.state_code}: Prices`,
    `${head} in ${city.city}, ${city.state_code}`,
  ]);
}

export function stateTitle(name: string, listings: Listing[]): string {
  const head = storageHead(listings);
  return firstWithin(TITLE_LIMIT, [
    `${head} in ${name}: Prices & Covered Options`,
    `${head} in ${name}: Prices`,
    `${head} in ${name}`,
  ]);
}

function coverCounts(listings: Listing[]): { covered: number; enclosed: number; open: number } {
  return {
    covered: listings.filter((listing) => listing.storage_types.includes('covered')).length,
    enclosed: listings.filter((listing) => listing.storage_types.includes('enclosed')).length,
    open: listings.filter((listing) => listing.storage_types.includes('open')).length,
  };
}

function fitDescription(options: string[]): string {
  const fit = options.find((option) => option.length >= 40 && option.length <= DESCRIPTION_LIMIT);
  return fit ?? options[options.length - 1].slice(0, DESCRIPTION_LIMIT);
}

function priceDescription(place: string, listings: Listing[]): string {
  const facts = priceFacts(listings);
  const boats = boatCount(listings);
  const covers = coverCounts(listings);
  const head = boats ? `RV and boat storage in ${place}` : `RV storage in ${place}`;
  const listed = facts.count === 1 ? '1 listing' : `${facts.count} listings`;
  const priced =
    facts.priced === 0
      ? 'No monthly price is posted.'
      : `${facts.priced} post a monthly price. Lowest ${formatMoney(Math.min(...facts.lowest))}/mo, median ${formatMoney(facts.median ?? 0)}/mo.`;
  const coverBits = [
    covers.covered ? `${covers.covered} covered` : '',
    covers.enclosed ? `${covers.enclosed} enclosed` : '',
  ].filter(Boolean);
  const cover = coverBits.length ? ` ${coverBits.join(', ')}.` : '';
  return fitDescription([
    `${head}. ${listed}. ${priced}${cover}`,
    `${head}. ${listed}. ${priced}`,
    `${head}. ${listed}. ${facts.priced ? `${facts.priced} post a monthly price.` : 'No monthly price is posted.'}`,
  ]);
}

export function placeDescription(place: string, listings: Listing[]): string {
  return priceDescription(place, listings);
}

export function cityPageDescription(city: Pick<City, 'id' | 'city' | 'state_code' | 'listings'>): string {
  return priceDescription(`${city.city}, ${city.state_code}`, city.listings);
}

export function statePageDescription(name: string, listings: Listing[]): string {
  return priceDescription(name, listings);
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

function priceIntro(place: string, listings: Listing[], kind: 'city' | 'state'): string {
  const facts = priceFacts(listings);
  const boats = boatCount(listings);
  const covers = coverCounts(listings);
  const listed = facts.count === 1 ? '1 facility is listed' : `${facts.count} facilities are listed`;
  const boatLine =
    boats === 0
      ? 'None of these listings say they store a boat.'
      : boats === 1
        ? '1 lists boat storage.'
        : `${boats} list boat storage.`;
  const sentences = [
    `${listed} for RV storage in ${place}. ${boatLine}`,
  ];
  if (facts.median == null) {
    sentences.push('No monthly price is posted on these listings.');
  } else {
    const priced = facts.priced === 1 ? '1 posts a monthly price' : `${facts.priced} post a monthly price`;
    sentences.push(
      `${priced}. The lowest posted monthly price is ${formatMoney(Math.min(...facts.lowest))}, and the median of those lowest monthly prices is ${formatMoney(facts.median)}.`,
    );
    if (marinaSkewsMedian(facts)) {
      sentences.push(marinaSentence(facts));
      if (kind === 'city' && facts.rvLots.length <= 8) {
        const rvLots = rvLotSentence(facts);
        if (rvLots) sentences.push(rvLots);
      } else if (facts.rvLots.length) {
        const rvCount = facts.rvLots.length === 1 ? '1 listing that stores an RV posts' : `${facts.rvLots.length} listings that store an RV post`;
        sentences.push(`${rvCount} a monthly price. Open the city or county page for those rates.`);
      }
    } else {
      const uniform = uniformPricedCover(listings);
      if (uniform) sentences.push(uniform);
    }
  }
  const coverBits: string[] = [];
  if (covers.covered) coverBits.push(covers.covered === 1 ? '1 lists covered RV storage' : `${covers.covered} list covered RV storage`);
  if (covers.enclosed) {
    coverBits.push(covers.enclosed === 1 ? '1 lists enclosed or indoor storage' : `${covers.enclosed} list enclosed or indoor storage`);
  }
  if (covers.open) coverBits.push(covers.open === 1 ? '1 lists open storage' : `${covers.open} list open storage`);
  if (coverBits.length) {
    const lead = `${coverBits[0].charAt(0).toUpperCase()}${coverBits[0].slice(1)}`;
    const rest = coverBits.slice(1);
    const joined = rest.length === 0 ? lead : rest.length === 1 ? `${lead}, and ${rest[0]}` : `${lead}, ${rest.slice(0, -1).join(', ')}, and ${rest.at(-1)}`;
    sentences.push(`${joined}.`);
  }
  sentences.push('A monthly price appears only when the facility printed one.');
  return sentences.join(' ');
}

function coveredPriceSentence(listings: Listing[]): string {
  const covered = listings.filter((listing) => listing.storage_types.includes('covered'));
  const amounts = covered.flatMap((listing) =>
    priceLines(listing)
      .filter((line) => line.unit === 'mo' && line.cover === 'covered')
      .map((line) => line.amount),
  );
  const count = covered.length === 1 ? '1 listing is covered RV storage' : `${covered.length} listings are covered RV storage`;
  if (!amounts.length) return `${count}. No covered monthly price is posted.`;
  return `${count}. The lowest posted covered monthly price is ${formatMoney(Math.min(...amounts))}.`;
}

export function cityPriceIntro(city: Pick<City, 'id' | 'city' | 'listings'>): string {
  const intro = priceIntro(city.city, city.listings, 'city');
  if (city.id !== 'phoenix-az' && city.id !== 'tucson-az') return intro;
  return `${intro} ${coveredPriceSentence(city.listings)}`;
}

export function statePriceIntro(name: string, listings: Listing[]): string {
  return priceIntro(name, listings, 'state');
}
