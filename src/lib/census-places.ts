import fs from 'node:fs';
import path from 'node:path';

export interface CensusPlace {
  name: string;
  lat: number;
  lng: number;
}

// 2024 Census Gazetteer place internal points.
// Source: https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_place_national.zip
const SUFFIXES = [
  ' metropolitan government (balance)',
  ' metropolitan government',
  ' unified government (balance)',
  ' unified government',
  ' consolidated government (balance)',
  ' consolidated government',
  ' metro government (balance)',
  ' urban county',
  ' metro township',
  ' city (balance)',
  ' (balance)',
  ' zona urbana',
  ' comunidad',
  ' CDP',
  ' city',
  ' town',
  ' village',
  ' borough',
  ' municipality',
  ' township',
  ' corporation',
];

interface Row {
  state: string;
  label: string;
  place: string;
  rank: number;
  lat: number;
  lng: number;
  active: boolean;
}

let cache: Row[] | null = null;

function norm(value: string): string {
  return value
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function splitName(label: string): { place: string; rank: number } {
  const lower = label.toLowerCase();
  for (let rank = 0; rank < SUFFIXES.length; rank += 1) {
    const suffix = SUFFIXES[rank].toLowerCase();
    if (lower.endsWith(suffix)) {
      return { place: label.slice(0, label.length - suffix.length).trim(), rank };
    }
  }
  return { place: label, rank: SUFFIXES.length };
}

function rows(): Row[] {
  if (cache) return cache;
  const file = path.join(process.cwd(), 'src/data/census-places.csv');
  cache = fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((line) => {
      const trimmed = line.trim();
      if (!trimmed) return [];
      const [state, label, latText, lngText, func] = trimmed.split('\t');
      const lat = Number(latText);
      const lng = Number(lngText);
      if (!state || !label || !Number.isFinite(lat) || !Number.isFinite(lng)) return [];
      const { place, rank } = splitName(label);
      return [{ state, label, place, rank, lat, lng, active: func === 'A' }];
    });
  return cache;
}

export function censusPlace(city: string, stateCode: string): CensusPlace | null {
  const wanted = norm(city);
  const state = stateCode.toUpperCase();
  if (!wanted || !state) return null;
  const matches = rows().filter((row) => row.state === state && norm(row.place) === wanted);
  matches.sort((a, b) => Number(b.active) - Number(a.active) || a.rank - b.rank || a.label.localeCompare(b.label));
  const best = matches[0];
  if (!best) return null;
  const same = matches.filter((row) => row.active === best.active && row.rank === best.rank);
  if (same.length > 1) return null;
  return { name: best.place, lat: best.lat, lng: best.lng };
}

export function censusAreaNote(places: CensusPlace[]): string | null {
  if (!places.length) return null;
  if (places.length === 1) {
    return `The facility itself has no published coordinate. The map is centered on ${places[0].name}, the Census place for the city on the listing, not the lot.`;
  }
  const names = places.map((place) => place.name).join(', ');
  return `The facilities themselves have no published coordinate. The map shows the Census places for ${names}, not the lots.`;
}

export function censusAreas(listings: { city: string; state_code: string }[]): CensusPlace[] {
  const seen = new Set<string>();
  const places: CensusPlace[] = [];
  for (const listing of listings) {
    const place = censusPlace(listing.city, listing.state_code);
    if (!place) continue;
    const key = `${place.lat},${place.lng}`;
    if (seen.has(key)) continue;
    seen.add(key);
    places.push(place);
  }
  return places;
}
