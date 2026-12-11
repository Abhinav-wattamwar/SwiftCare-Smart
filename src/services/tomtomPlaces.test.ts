import assert from 'node:assert/strict';
import test from 'node:test';

const servicePath = './tomtomPlaces';

test('nearby place search requests pharmacies and diagnostic labs, then sorts by distance', async () => {
  const service = await import(servicePath).catch(() => null);
  assert.equal(typeof service?.searchNearbyCarePlaces, 'function');
  if (!service) return;

  const requests: Array<Record<string, unknown>> = [];
  const fixtures: Record<string, unknown> = {
    pharmacy: {
      results: [
        {
          id: 'pharmacy-far',
          title: 'Care Pharmacy',
          position: { coordinates: [79.1, 21.1] },
          distanceInMeters: 2200,
          address: { street: 'Main Road', houseNumber: '12', municipality: 'Nagpur' },
          contacts: [{ phones: ['0712-111111'], websites: ['https://care.example.test'] }],
        },
      ],
    },
    'diagnostic laboratory': {
      results: [
        {
          id: 'lab-near',
          title: 'City Diagnostics',
          position: { coordinates: [79.11, 21.11] },
          distanceInMeters: 900,
          address: { freeformAddress: '4 Clinic Lane, Nagpur' },
          contacts: [],
        },
      ],
    },
  };
  const fakeFetch = async (_input: RequestInfo | URL, init?: RequestInit) => {
    requests.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
    const request = requests[requests.length - 1];
    return {
      ok: true,
      json: async () => fixtures[String(request.query)],
    } as Response;
  };

  const search = await service.searchNearbyCarePlaces(
    { latitude: 21.12, longitude: 79.12 },
    5,
    'test-key',
    fakeFetch,
  );

  assert.deepEqual(requests.map((request) => request.query).sort(), ['diagnostic laboratory', 'pharmacy']);
  assert.deepEqual((requests[0].origin as { coordinates: number[] }).coordinates, [79.12, 21.12]);
  assert.equal((requests[0].filters as { countryCodesIso2: string[] }).countryCodesIso2[0], 'IN');
  assert.equal((requests[0].filters as { geometry: { radiusInMeters: number } }).geometry.radiusInMeters, 5000);
  assert.equal(search.source, 'tomtom');
  assert.deepEqual(search.places.map((place: { id: string }) => place.id), ['lab-near', 'pharmacy-far']);
  assert.equal(search.places[0].kind, 'lab');
  assert.equal(search.places[1].address, '12, Main Road, Nagpur');
  assert.equal(search.places[1].phone, '0712-111111');
  assert.equal(search.places[1].website, 'https://care.example.test/');
});

test('nearby place search uses OpenStreetMap when no TomTom key is configured', async () => {
  const service = await import(servicePath).catch(() => null);
  assert.equal(typeof service?.searchNearbyCarePlaces, 'function');
  if (!service) return;

  let requestUrl = '';
  let query = '';
  const result = await service.searchNearbyCarePlaces(
    { latitude: 21.1458, longitude: 79.0882 },
    5,
    '',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      requestUrl = String(input);
      query = new URLSearchParams(String(init?.body)).get('data') ?? '';
      return {
        ok: true,
        json: async () => ({
          elements: [
            {
              type: 'node', id: 101, lat: 21.146, lon: 79.0885,
              tags: { name: 'Central Chemist', amenity: 'pharmacy', 'addr:street': 'Main Road', phone: '0712 123456' },
            },
            {
              type: 'way', id: 202, center: { lat: 21.147, lon: 79.09 },
              tags: { name: 'City Diagnostics', healthcare: 'laboratory', website: 'https://lab.example.test' },
            },
          ],
        }),
      } as Response;
    },
  );

  assert.equal(result.source, 'openstreetmap');
  assert.equal(requestUrl, 'https://overpass-api.de/api/interpreter');
  assert.match(query, /around:5000,21\.145800,79\.088200/);
  assert.match(query, /"amenity"="pharmacy"/);
  assert.match(query, /"healthcare"="laboratory"/);
  assert.match(query, /out tags center;/);
  assert.deepEqual(result.places.map((place: { kind: string }) => place.kind), ['pharmacy', 'lab']);
  assert.equal(result.places[0].address, 'Main Road');
  assert.equal(result.places[0].phone, '0712 123456');
  assert.equal(result.places[1].website, 'https://lab.example.test/');
});

test('nearby place search falls back to OpenStreetMap when TomTom rejects the configured key', async () => {
  const service = await import(servicePath).catch(() => null);
  assert.equal(typeof service?.searchNearbyCarePlaces, 'function');
  if (!service) return;

  let osmRequested = false;
  const result = await service.searchNearbyCarePlaces(
    { latitude: 21.1458, longitude: 79.0882 },
    2,
    'invalid-test-key',
    async (input: RequestInfo | URL) => {
      if (String(input).includes('overpass-api.de')) {
        osmRequested = true;
        return {
          ok: true,
          json: async () => ({
            elements: [{
              type: 'node', id: 303, lat: 21.1459, lon: 79.0883,
              tags: { name: 'Fallback Pharmacy', amenity: 'pharmacy' },
            }],
          }),
        } as Response;
      }
      return { ok: false, status: 401, json: async () => ({}) } as Response;
    },
  );

  assert.equal(osmRequested, true);
  assert.equal(result.source, 'openstreetmap');
  assert.equal(result.places[0].name, 'Fallback Pharmacy');
});

test('nearby place search turns provider failures into a plain error code', async () => {
  const service = await import(servicePath).catch(() => null);
  assert.equal(typeof service?.searchNearbyCarePlaces, 'function');
  if (!service) return;

  await assert.rejects(
    service.searchNearbyCarePlaces(
      { latitude: 21, longitude: 79 },
      2,
      'test-key',
      async () => ({ ok: false, status: 503, json: async () => ({}) }) as Response,
    ),
    (error: { code?: string }) => error.code === 'request-failed',
  );
});
