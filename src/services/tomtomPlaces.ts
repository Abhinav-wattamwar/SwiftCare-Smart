import type { RadiusKm } from '../types/swiftcare';
import type { BrowserLocation } from './browserLocation';

export type NearbyPlaceKind = 'pharmacy' | 'lab';
export type NearbyPlacesSource = 'tomtom' | 'openstreetmap';

export interface NearbyCarePlace {
  id: string;
  kind: NearbyPlaceKind;
  name: string;
  address: string;
  distanceKm: number;
  latitude: number;
  longitude: number;
  phone?: string;
  website?: string;
}

export interface NearbyPlacesSearch {
  source: NearbyPlacesSource;
  places: NearbyCarePlace[];
}

export type NearbyPlacesErrorCode = 'request-failed';

export class NearbyPlacesError extends Error {
  constructor(public readonly code: NearbyPlacesErrorCode, message: string) {
    super(message);
    this.name = 'NearbyPlacesError';
  }
}

interface TomTomResult {
  id?: string;
  title?: string;
  position?: { coordinates?: [number, number] };
  distanceInMeters?: number;
  address?: {
    freeformAddress?: string;
    locality?: string;
    streetName?: string;
    street?: string;
    streetNumber?: string;
    houseNumber?: string;
    municipalitySubdivision?: string;
    municipality?: string;
  };
  contacts?: Array<{ phones?: string[]; websites?: string[] }>;
}

interface TomTomResponse {
  results?: TomTomResult[];
}

interface OpenStreetMapElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
}

interface OpenStreetMapResponse {
  elements?: OpenStreetMapElement[];
}

export function getTomTomApiKey(): string {
  return import.meta.env.VITE_TOMTOM_API_KEY?.trim() ?? '';
}

function distanceKm(from: BrowserLocation, latitude: number, longitude: number): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = radians(latitude - from.latitude);
  const dLon = radians(longitude - from.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(from.latitude)) * Math.cos(radians(latitude)) * Math.sin(dLon / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function safePhone(value?: string): string | undefined {
  if (!value) return undefined;
  const phone = value.replace(/[^\d+*#(),;\- ]/g, '').trim();
  return /\d/.test(phone) ? phone : undefined;
}

function safeWebsite(value?: string): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value.startsWith('www.') ? `https://${value}` : value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function mapResults(
  response: TomTomResponse,
  kind: NearbyPlaceKind,
  location: BrowserLocation,
): NearbyCarePlace[] {
  return (response.results ?? []).flatMap((result, index) => {
    const coordinates = result.position?.coordinates;
    const longitude = coordinates?.[0];
    const latitude = coordinates?.[1];
    if (!result.title || typeof longitude !== 'number' || typeof latitude !== 'number') return [];

    const contact = result.contacts?.[0];
    const address = result.address?.freeformAddress ?? (
      [
        result.address?.houseNumber ?? result.address?.streetNumber,
        result.address?.street ?? result.address?.streetName,
        result.address?.municipalitySubdivision ?? result.address?.locality,
        result.address?.municipality,
      ]
        .filter(Boolean)
        .join(', ') || 'Address not provided'
    );

    return [{
      id: result.id ?? `${kind}-${latitude}-${longitude}-${index}`,
      kind,
      name: result.title,
      address,
      distanceKm: Math.max(0, (result.distanceInMeters ?? distanceKm(location, latitude, longitude) * 1000) / 1000),
      latitude,
      longitude,
      ...(safePhone(contact?.phones?.[0]) ? { phone: safePhone(contact?.phones?.[0]) } : {}),
      ...(safeWebsite(contact?.websites?.[0]) ? { website: safeWebsite(contact?.websites?.[0]) } : {}),
    }];
  });
}

async function searchTomTom(
  location: BrowserLocation,
  radiusKm: RadiusKm,
  apiKey: string,
  fetchImpl: typeof fetch,
): Promise<NearbyCarePlace[]> {
  const queries: Array<{ query: string; kind: NearbyPlaceKind }> = [
    { query: 'pharmacy', kind: 'pharmacy' },
    { query: 'diagnostic laboratory', kind: 'lab' },
  ];

  const responses = await Promise.all(queries.map(async ({ query, kind }) => {
    const response = await fetchImpl('https://api.tomtom.com/maps/orbis/places/discover', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'TomTom-Api-Key': apiKey,
        'TomTom-Api-Version': '3',
        Attributes: 'results(id,title,position(coordinates),distanceInMeters,address(street,houseNumber,municipality,municipalitySubdivision),contacts(phones,websites))',
      },
      body: JSON.stringify({
        query,
        origin: { type: 'point', coordinates: [location.longitude, location.latitude] },
        maxResults: 25,
        geopoliticalView: 'IN',
        filters: {
          types: ['poi'],
          countryCodesIso2: ['IN'],
          geometry: {
            type: 'circle',
            center: [location.longitude, location.latitude],
            radiusInMeters: radiusKm * 1000,
          },
        },
        preferences: {
          geometry: { type: 'point', coordinates: [location.longitude, location.latitude] },
        },
      }),
    });
    if (!response.ok) throw new Error(`TomTom response ${response.status}`);
    const data = await response.json() as TomTomResponse;
    return mapResults(data, kind, location);
  }));

  return responses.flat();
}

function openStreetMapQuery(location: BrowserLocation, radiusKm: RadiusKm): string {
  const radiusMeters = radiusKm * 1000;
  const latitude = location.latitude.toFixed(6);
  const longitude = location.longitude.toFixed(6);
  const around = (tag: string) => `nwr(around:${radiusMeters},${latitude},${longitude})[${tag}];`;
  return [
    '[out:json][timeout:25];',
    '(',
    around('"amenity"="pharmacy"'),
    around('"healthcare"="pharmacy"'),
    around('"shop"="chemist"'),
    around('"healthcare"="laboratory"'),
    ');',
    'out tags center;',
  ].join('\n');
}

function mapOpenStreetMapResults(
  response: OpenStreetMapResponse,
  location: BrowserLocation,
  radiusKm: RadiusKm,
): NearbyCarePlace[] {
  return (response.elements ?? []).flatMap((element) => {
    const tags = element.tags ?? {};
    const isPharmacy = tags.amenity === 'pharmacy' || tags.healthcare === 'pharmacy' || tags.shop === 'chemist';
    const isLab = tags.healthcare === 'laboratory';
    const kind: NearbyPlaceKind | null = isPharmacy ? 'pharmacy' : isLab ? 'lab' : null;
    const latitude = element.lat ?? element.center?.lat;
    const longitude = element.lon ?? element.center?.lon;
    const name = tags.name?.trim() || tags.brand?.trim() || tags.operator?.trim();
    if (!kind || !name || typeof latitude !== 'number' || typeof longitude !== 'number') return [];

    const distance = distanceKm(location, latitude, longitude);
    if (distance > radiusKm + 0.01) return [];

    const address = tags['addr:full'] ?? (
      [
        tags['addr:housenumber'],
        tags['addr:street'],
        tags['addr:suburb'] ?? tags['addr:neighbourhood'],
        tags['addr:city'] ?? tags['addr:town'] ?? tags['addr:village'],
        tags['addr:postcode'],
      ].filter(Boolean).join(', ') || 'Address not listed on OpenStreetMap'
    );

    const phone = safePhone(tags.phone ?? tags['contact:phone']);
    const website = safeWebsite(tags.website ?? tags['contact:website']);
    return [{
      id: `${element.type}/${element.id}`,
      kind,
      name,
      address,
      distanceKm: distance,
      latitude,
      longitude,
      ...(phone ? { phone } : {}),
      ...(website ? { website } : {}),
    }];
  });
}

async function searchOpenStreetMap(
  location: BrowserLocation,
  radiusKm: RadiusKm,
  fetchImpl: typeof fetch,
): Promise<NearbyCarePlace[]> {
  const response = await fetchImpl('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: new URLSearchParams({ data: openStreetMapQuery(location, radiusKm) }),
  });
  if (!response.ok) throw new Error(`OpenStreetMap response ${response.status}`);
  const data = await response.json() as OpenStreetMapResponse;
  return mapOpenStreetMapResults(data, location, radiusKm);
}

function dedupeAndSort(places: NearbyCarePlace[]): NearbyCarePlace[] {
  const unique = new Map<string, NearbyCarePlace>();
  places.forEach((place) => {
    const key = `${place.kind}:${place.id}`;
    if (!unique.has(key)) unique.set(key, place);
  });
  return [...unique.values()].sort((a, b) => a.distanceKm - b.distanceKm);
}

export async function searchNearbyCarePlaces(
  location: BrowserLocation,
  radiusKm: RadiusKm,
  apiKey = getTomTomApiKey(),
  fetchImpl: typeof fetch = fetch,
): Promise<NearbyPlacesSearch> {
  try {
    if (apiKey.trim()) {
      try {
        const places = await searchTomTom(location, radiusKm, apiKey.trim(), fetchImpl);
        return { source: 'tomtom', places: dedupeAndSort(places) };
      } catch {
        const places = await searchOpenStreetMap(location, radiusKm, fetchImpl);
        return { source: 'openstreetmap', places: dedupeAndSort(places) };
      }
    }
    const places = await searchOpenStreetMap(location, radiusKm, fetchImpl);
    return { source: 'openstreetmap', places: dedupeAndSort(places) };
  } catch {
    throw new NearbyPlacesError('request-failed', 'Nearby places are temporarily unavailable. Check your connection and try again.');
  }
}
