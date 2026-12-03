import { normalizeZip, type ZipCentroid } from './zips';

export type MapApprox = 'exact' | 'street' | 'zip';

export interface MappableListing {
  lat: number | null;
  lng: number | null;
  postal_code: string | null;
  coord_from?: 'census-street' | null;
}

export function listingMapPoint(
  listing: MappableListing,
  centroids: Record<string, ZipCentroid>,
): { lat: number; lng: number; approx: MapApprox } | null {
  if (listing.lat != null && listing.lng != null) {
    return {
      lat: listing.lat,
      lng: listing.lng,
      approx: listing.coord_from === 'census-street' ? 'street' : 'exact',
    };
  }
  const zip = normalizeZip(listing.postal_code);
  const centroid = zip ? centroids[zip] : undefined;
  if (!centroid) return null;
  return { lat: centroid.lat, lng: centroid.lng, approx: 'zip' };
}
