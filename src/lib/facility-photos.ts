import fs from 'node:fs';
import path from 'node:path';

export interface FacilityPhoto {
  creator: string;
  captured_at: string;
  source_url: string;
  source_kind?: 'mapillary' | 'website' | 'social' | 'google' | 'satellite';
  mapillary_image_id?: string;
  license: string;
  width: number;
  height: number;
  files: {
    '640': string;
    '1024': string;
  };
}

export function facilityCredit(photo: FacilityPhoto, facilityName: string): string {
  if (photo.source_kind === 'website') return `Photo: ${facilityName} website`;
  if (photo.source_kind === 'social') return `Photo: ${facilityName} social page`;
  if (photo.source_kind === 'google') return `Photo: Google imagery of ${facilityName}`;
  if (photo.source_kind === 'satellite') return 'Satellite imagery: Esri, Maxar, Earthstar Geographics';
  return `Photo: ${photo.creator} / Mapillary, CC BY-SA 4.0`;
}

let cache: Record<string, FacilityPhoto | FacilityPhoto[]> | null = null;

function load(): Record<string, FacilityPhoto | FacilityPhoto[]> {
  if (!cache) {
    const file = path.join(process.cwd(), 'src/data/facility-photos.json');
    cache = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, FacilityPhoto | FacilityPhoto[]>;
  }
  return cache;
}

export function facilityGallery(slug: string): FacilityPhoto[] {
  const value = load()[slug];
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

export function facilityPhoto(slug: string): FacilityPhoto | null {
  return facilityGallery(slug)[0] ?? null;
}

export function facilityPhotos(): Record<string, FacilityPhoto | FacilityPhoto[]> {
  return load();
}
