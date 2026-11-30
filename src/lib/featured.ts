import type { Listing } from './data';
import { facilityPhoto } from './facility-photos';

const EPOCH = Date.UTC(2026, 0, 5);
const WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

export function rotationWindow(now = Date.now()): { index: number; start: string; end: string } {
  const window = Math.floor((now - EPOCH) / WINDOW_MS);
  const start = new Date(EPOCH + window * WINDOW_MS);
  const end = new Date(EPOCH + (window + 1) * WINDOW_MS - 24 * 60 * 60 * 1000);
  const label = (date: Date) =>
    date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  return { index: window, start: label(start), end: label(end) };
}

export function pickRotatingListing(listings: Listing[], now = Date.now()): Listing | null {
  const withPhoto = listings.filter((listing) => facilityPhoto(listing.slug));
  const pool = (withPhoto.length ? withPhoto : listings).slice().sort((a, b) => a.slug.localeCompare(b.slug));
  if (!pool.length) return null;
  const { index } = rotationWindow(now);
  const slot = ((index % pool.length) + pool.length) % pool.length;
  return pool[slot] ?? null;
}
