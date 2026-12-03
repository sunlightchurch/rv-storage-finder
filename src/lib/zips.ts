import fs from 'node:fs';
import path from 'node:path';

export interface ZipCentroid {
  lat: number;
  lng: number;
}

let cache: Record<string, ZipCentroid> | null = null;

// Census ZIP Code Tabulation Area internal points. This is the same
// public/zcta.csv the near-me search uses, so a city added with a ZIP
// can be placed without a second, partial centroid list. A pin from
// this table is the ZIP area center, not a street address.
export function zipCentroids(): Record<string, ZipCentroid> {
  if (cache) return cache;
  const file = path.join(process.cwd(), 'public/zcta.csv');
  const centroids: Record<string, ZipCentroid> = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [zip, latText, lngText] = trimmed.split(',');
    const lat = Number(latText);
    const lng = Number(lngText);
    if (!zip || zip === 'zip' || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    centroids[zip] = { lat, lng };
  }
  cache = centroids;
  return cache;
}

export function normalizeZip(value: string | null): string | null {
  if (!value) return null;
  const digits = String(value).replace(/\D/g, '');
  if (digits.length < 5) return null;
  return digits.slice(0, 5);
}
