import assert from 'node:assert/strict';
import test from 'node:test';

const servicePath = './browserLocation';

test('browser location reads one position without enabling continuous tracking', async () => {
  const service = await import(servicePath).catch(() => null);
  assert.equal(typeof service?.getBrowserLocation, 'function');
  if (!service) return;

  let options: PositionOptions | undefined;
  const geolocation = {
    getCurrentPosition(success: PositionCallback, _error?: PositionErrorCallback, receivedOptions?: PositionOptions) {
      options = receivedOptions;
      success({
        coords: { latitude: 21.1458, longitude: 79.0882, accuracy: 25 } as GeolocationCoordinates,
        timestamp: Date.now(),
      } as GeolocationPosition);
    },
  } as Pick<Geolocation, 'getCurrentPosition'>;

  const location = await service.getBrowserLocation(geolocation);

  assert.deepEqual(location, { latitude: 21.1458, longitude: 79.0882 });
  assert.equal(options?.maximumAge, 300000);
  assert.equal(options?.timeout, 12000);
});

test('browser location maps a denied permission to a user-safe error', async () => {
  const service = await import(servicePath).catch(() => null);
  assert.equal(typeof service?.getBrowserLocation, 'function');
  if (!service) return;

  const geolocation = {
    getCurrentPosition(_success: PositionCallback, error?: PositionErrorCallback) {
      error?.({ code: 1, message: 'raw browser message' } as GeolocationPositionError);
    },
  } as Pick<Geolocation, 'getCurrentPosition'>;

  await assert.rejects(
    service.getBrowserLocation(geolocation),
    (error: { code?: string; message?: string }) =>
      error.code === 'permission-denied' && error.message === 'Location permission was denied.',
  );
});
