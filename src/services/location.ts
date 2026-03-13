import {PermissionsAndroid, Platform} from 'react-native';
import Geolocation, {
  GeolocationError,
  GeolocationOptions,
  GeolocationResponse,
} from '@react-native-community/geolocation';
import RNAndroidLocationEnabler from 'react-native-android-location-enabler';

export type LocationFix = {
  lat: number;
  lng: number;
  accuracy?: number;
  altitude?: number;
  heading?: number;
  speed?: number;
  updatedAtMs: number;
};

export async function ensureLocationPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const fine = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
  const coarse = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;

  const fineGranted = await PermissionsAndroid.check(fine);
  const coarseGranted = await PermissionsAndroid.check(coarse);
  if (fineGranted || coarseGranted) return true;

  const result = await PermissionsAndroid.requestMultiple([fine, coarse]);
  return (
    result[fine] === PermissionsAndroid.RESULTS.GRANTED ||
    result[coarse] === PermissionsAndroid.RESULTS.GRANTED
  );
}

export async function ensureLocationServicesEnabled(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    await RNAndroidLocationEnabler.promptForEnableLocationIfNeeded({
      interval: 5000,
      fastInterval: 2000,
    });
    return true;
  } catch {
    return false;
  }
}

function toFix(pos: GeolocationResponse): LocationFix {
  const {coords, timestamp} = pos;
  return {
    lat: coords.latitude,
    lng: coords.longitude,
    accuracy: coords.accuracy ?? undefined,
    altitude: coords.altitude ?? undefined,
    heading: coords.heading ?? undefined,
    speed: coords.speed ?? undefined,
    updatedAtMs: typeof timestamp === 'number' ? timestamp : Date.now(),
  };
}

export function getCurrentLocationFix(timeoutMs = 10000): Promise<LocationFix> {
  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      pos => resolve(toFix(pos)),
      err => reject(err),
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 0,
      },
    );
  });
}

export function startLocationPolling(
  onFix: (fix: LocationFix) => void,
  onError?: (err: GeolocationError) => void,
  intervalMs = 5000,
) {
  const options: GeolocationOptions = {
    enableHighAccuracy: true,
    timeout: 10000,
    maximumAge: 0,
  };

  const tick = () => {
    Geolocation.getCurrentPosition(
      pos => onFix(toFix(pos)),
      err => onError?.(err),
      options,
    );
  };

  tick();
  const id = setInterval(tick, intervalMs);
  return id;
}

export function stopLocationPolling(id: ReturnType<typeof setInterval>) {
  clearInterval(id);
}
