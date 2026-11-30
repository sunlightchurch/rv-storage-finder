import fs from 'node:fs';
import path from 'node:path';

export interface FacilityRating {
  rating: number;
  reviewCount: number;
  sourceUrl: string;
  checked: string;
}

interface RatingRow {
  rating: number;
  review_count: number;
  source_url: string;
  checked: string;
}

let cache: Record<string, FacilityRating> | null = null;

function load(): Record<string, FacilityRating> {
  if (cache) return cache;
  const file = path.join(process.cwd(), 'src/data/google-ratings.json');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, RatingRow>;
  const ratings: Record<string, FacilityRating> = {};
  for (const [slug, row] of Object.entries(raw)) {
    ratings[slug] = {
      rating: row.rating,
      reviewCount: row.review_count,
      sourceUrl: row.source_url,
      checked: row.checked,
    };
  }
  cache = ratings;
  return ratings;
}

export function facilityRating(slug: string): FacilityRating | null {
  return load()[slug] ?? null;
}

export function ratingFields(slug: string): { rating?: number; reviewCount?: number } {
  const row = facilityRating(slug);
  if (!row) return {};
  return { rating: row.rating, reviewCount: row.reviewCount };
}

export function ratingCatalogSize(): number {
  return Object.keys(load()).length;
}
