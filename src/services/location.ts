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

export type AddressParts = {
  village?: string;
  district?: string;
  state?: string;
  postcode?: string;
};

export type AddressResult = {
  line: string;
  parts: AddressParts;
};

const ADDRESS_MIN_INTERVAL_MS = 2 * 60 * 1000;
const ADDRESS_MIN_DISTANCE_M = 100;
let lastAddressAtMs = 0;
let lastAddressFix: LocationFix | null = null;

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

function distanceMeters(a: LocationFix, b: LocationFix) {
  const R = 6371000;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export async function maybeReverseGeocodeAddress(
  fix: LocationFix,
  opts?: {force?: boolean},
): Promise<AddressResult | null> {
  const now = Date.now();
  const force = opts?.force === true;
  if (!force) {
    if (lastAddressAtMs && now - lastAddressAtMs < ADDRESS_MIN_INTERVAL_MS) return null;
    if (lastAddressFix && distanceMeters(lastAddressFix, fix) < ADDRESS_MIN_DISTANCE_M)
      return null;
  }

  const url =
    'https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1' +
    `&lat=${encodeURIComponent(fix.lat)}` +
    `&lon=${encodeURIComponent(fix.lng)}` +
    '&zoom=18';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const res = await fetch(url, {
    signal: controller.signal,
    headers: {
      'Accept-Language': 'en',
      'User-Agent': 'timerapp/0.1',
    },
  }).finally(() => clearTimeout(timeout));
  if (!res.ok) return null;
  const json = (await res.json()) as any;
  const addr = json?.address ?? {};
  const village =
    addr.village || addr.town || addr.city || addr.hamlet || addr.suburb || addr.neighbourhood;
  const district = addr.state_district || addr.district || addr.county;
  const state = addr.state;
  const postcode =
    addr.postcode || addr.postal_code || addr.postalcode || addr.pincode || addr.pin;
  const parts = [village, district, state, postcode].filter(Boolean);
  const display = parts.length ? parts.join(', ') : String(json?.display_name ?? '').trim();
  const line = display || 'Unknown';

  lastAddressAtMs = now;
  lastAddressFix = fix;
  return {
    line,
    parts: {village, district, state, postcode},
  };
}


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
