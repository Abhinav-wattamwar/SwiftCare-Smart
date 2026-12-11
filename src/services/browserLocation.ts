export interface BrowserLocation {
  latitude: number;
  longitude: number;
}

export type BrowserLocationErrorCode =
  | 'permission-denied'
  | 'position-unavailable'
  | 'timeout'
  | 'unsupported';

export class BrowserLocationError extends Error {
  constructor(public readonly code: BrowserLocationErrorCode, message: string) {
    super(message);
    this.name = 'BrowserLocationError';
  }
}

function toLocationError(error: GeolocationPositionError): BrowserLocationError {
  if (error.code === 1) {
    return new BrowserLocationError('permission-denied', 'Location permission was denied.');
  }
  if (error.code === 3) {
    return new BrowserLocationError('timeout', 'Your location could not be found in time. Please try again.');
  }
  return new BrowserLocationError('position-unavailable', 'Your location is unavailable. Check your device settings and try again.');
}

export function getBrowserLocation(
  geolocation: Pick<Geolocation, 'getCurrentPosition'> | undefined =
    typeof navigator === 'undefined' ? undefined : navigator.geolocation,
): Promise<BrowserLocation> {
  if (!geolocation) {
    return Promise.reject(
      new BrowserLocationError('unsupported', 'This browser does not support location access.'),
    );
  }

  return new Promise((resolve, reject) => {
    geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      (error) => reject(toLocationError(error)),
      { maximumAge: 300000, timeout: 12000, enableHighAccuracy: false },
    );
  });
}
