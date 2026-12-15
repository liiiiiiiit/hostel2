import type { Hostel } from '../types/index.js';

const sampleGallery = [
  '/images/hero/hostels.webp',
  '/images/staging-hostels/hostel-private.webp',
  '/images/staging-hostels/hostel-bunks.webp',
  '/images/staging-hostels/hostel-room.webp',
];

export function stagingHostelPhotos(hostel: Hostel): Hostel {
  const fixture = /^demo-[a-f0-9]{8}-hostel-([1-9]\d{0,3})$/.exec(hostel.slug);
  if (!fixture && !hostel.sampleContent) return hostel;

  const placeholder = hostel.photos.length === 1 && hostel.media?.some(
    (image) => image.url === hostel.photos[0] && image.alt.en === 'SYNTHETIC — Placeholder 1',
  );
  const externalSample = hostel.sampleContent && hostel.photos.every((url) => url.startsWith('https://'));
  if (hostel.photos.length && !placeholder && !externalSample) return hostel;

  const start = fixture ? Number(fixture[1]) - 1 : 0;
  const photos = [0, 1, 2].map((offset) => sampleGallery[(start + offset) % sampleGallery.length]);
  return { ...hostel, photos };
}
