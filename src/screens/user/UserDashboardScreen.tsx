import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import firestore from '@react-native-firebase/firestore';
import Feather from 'react-native-vector-icons/Feather';

import {useAuth} from '../../state/AuthProvider';
import {
  activeTimerDoc,
  activityLogsCol,
  timerSessionsCol,
  userDoc,
} from '../../firebase/firestoreRefs';
import {Button, Screen} from '../../ui/components';
import {colors} from '../../ui/navTheme';
import {formatHms, greetingForNow} from '../../services/timeFormat';
import {startTimerForegroundService, stopTimerForegroundService} from '../../services/timerForegroundService';
import {
  stopLocationPolling,
  ensureLocationPermission,
  ensureLocationServicesEnabled,
  getCurrentLocationFix,
  type LocationFix,
  maybeReverseGeocodeAddress,
  startLocationPolling,
} from '../../services/location';

type ActiveTimerDoc = {
  uid: string;
  userName: string;
  startMs: number;
  status: 'running';
  startedAt?: any;
  location?: any;
};

export function UserDashboardScreen() {
  const {firebaseUser, profile} = useAuth();
  const uid = firebaseUser?.uid ?? '';

  const [activeTimer, setActiveTimer] = useState<ActiveTimerDoc | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [busy, setBusy] = useState(false);
  const [busyAction, setBusyAction] = useState<'start' | 'stop' | 'kill' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const locationWatchId = useRef<ReturnType<typeof setInterval> | null>(null);
  const didPromptLocation = useRef(false);
  const lastAddressRef = useRef<string | null>(null);

  useEffect(() => {
    if (didPromptLocation.current) return;
    didPromptLocation.current = true;
    (async () => {
      const ok = await ensureLocationPermission();
      if (!ok) {
        setNotice('Location permission is required to start tracking.');
        return;
      }
      const servicesOk = await ensureLocationServicesEnabled();
      if (!servicesOk) {
        setNotice('Please turn on Location (GPS) to start tracking.');
        return;
      }
      try {
        // Trigger system "Turn on location" dialog if GPS is off.
        await getCurrentLocationFix(5000);
      } catch {
        // ignore; Start will handle errors explicitly
      }
    })();
  }, []);

  const greeting = useMemo(() => {
    const name = profile?.name || firebaseUser?.displayName || 'there';
    return greetingForNow(name);
  }, [profile?.name, firebaseUser?.displayName]);

  useEffect(() => {
    if (!uid) return;
    const unsub = activeTimerDoc(uid).onSnapshot(snap => {
      if (!snap.exists) {
        setActiveTimer(null);
        return;
      }
      const data = snap.data() as ActiveTimerDoc;
      const startMs = Number((data as any).startMs);
      if (!Number.isFinite(startMs)) {
        setActiveTimer(null);
        void activeTimerDoc(uid).delete();
        return;
      }
      setActiveTimer({...data, startMs});
    });
    return unsub;
  }, [uid]);

  useEffect(() => {
    if (!activeTimer) return;
    const startMs = Number(activeTimer.startMs);
    if (!Number.isFinite(startMs)) {
      setElapsedSec(0);
      return;
    }
    const id = setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    }, 1000);
    setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    return () => clearInterval(id);
  }, [activeTimer?.startMs]);

  useEffect(() => {
    (async () => {
      if (!activeTimer) {
        await stopTimerForegroundService();
        return;
      }
      await startTimerForegroundService(activeTimer.startMs);
    })();
  }, [activeTimer?.startMs]);

  useEffect(() => {
    if (!uid) return;
    if (!activeTimer) {
      if (locationWatchId.current != null) {
        stopLocationPolling(locationWatchId.current);
        locationWatchId.current = null;
      }
      return;
    }

    let cancelled = false;
    (async () => {
      const ok = await ensureLocationPermission();
      if (!ok || cancelled) return;

      if (locationWatchId.current == null) {
        try {
          const fix = await getCurrentLocationFix();
          await writeLocation(fix);
        } catch {
          // ignore initial fix errors; watch may still succeed
        }
        locationWatchId.current = startLocationPolling(
          fix => {
            void writeLocation(fix);
          },
          () => {},
          5000,
        );
      }
    })();

    return () => {
      cancelled = true;
      if (locationWatchId.current != null) {
        stopLocationPolling(locationWatchId.current);
        locationWatchId.current = null;
      }
    };
  }, [uid, activeTimer?.startMs]);

  const compactDeep = (value: any): any => {
    if (value === undefined) return undefined;
    if (Array.isArray(value)) {
      return value.map(compactDeep).filter(v => v !== undefined);
    }
    if (value && typeof value === 'object') {
      const proto = Object.getPrototypeOf(value);
      const isPlain = proto === Object.prototype || proto === null;
      if (!isPlain) return value;
      const next: Record<string, any> = {};
      Object.entries(value).forEach(([k, v]) => {
        const cv = compactDeep(v);
        if (cv !== undefined) next[k] = cv;
      });
      return next;
    }
    return value;
  };

  const toNestedObject = (updates: Record<string, any>) => {
    const result: Record<string, any> = {};
    Object.entries(updates).forEach(([path, value]) => {
      if (!path.includes('.')) {
        result[path] = value;
        return;
      }
      const parts = path.split('.');
      let cursor: Record<string, any> = result;
      for (let i = 0; i < parts.length - 1; i += 1) {
        const key = parts[i];
        if (!cursor[key] || typeof cursor[key] !== 'object' || Array.isArray(cursor[key])) {
          cursor[key] = {};
        }
        cursor = cursor[key];
      }
      cursor[parts[parts.length - 1]] = value;
    });
    return result;
  };

  const updateOrSet = async (
    ref: ReturnType<typeof userDoc>,
    updates: Record<string, any>,
  ) => {
    try {
      await ref.update(updates);
    } catch {
      await ref.set(toNestedObject(updates), {merge: true});
    }
  };

  function makeLocationPayload(fix: LocationFix) {
    return compactDeep({
      ...fix,
      updatedAt: firestore.FieldValue.serverTimestamp(),
    });
  }

  async function writeLocation(fix: LocationFix, opts?: {forceAddress?: boolean}) {
    if (!uid) return;
    const location = makeLocationPayload(fix);
    const activeUpdates: Record<string, any> = {};
    const userUpdates: Record<string, any> = {};
    const setIf = (key: string, value: any) => {
      if (value === undefined) return;
      activeUpdates[`location.${key}`] = value;
      userUpdates[`lastLocation.${key}`] = value;
    };
    setIf('lat', location.lat);
    setIf('lng', location.lng);
    setIf('accuracy', location.accuracy);
    setIf('altitude', location.altitude);
    setIf('heading', location.heading);
    setIf('speed', location.speed);
    setIf('updatedAtMs', location.updatedAtMs);
    setIf('updatedAt', location.updatedAt);
    if (lastAddressRef.current) {
      activeUpdates['location.addressLine'] = lastAddressRef.current;
      userUpdates['lastLocation.addressLine'] = lastAddressRef.current;
    }
    await Promise.all([
      updateOrSet(activeTimerDoc(uid), activeUpdates),
      updateOrSet(userDoc(uid), userUpdates),
    ]);
    await writeAddress(fix, opts?.forceAddress === true);
  }

  async function writeAddress(fix: LocationFix, force: boolean) {
    if (!uid) return;
    const address = await maybeReverseGeocodeAddress(fix, {force}).catch(err => {
      if (__DEV__) {
        // eslint-disable-next-line no-console
        console.log('Address lookup failed', err?.message ?? err);
      }
      return null;
    });
    if (!address) return;
    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.log('Address lookup ok', address);
    }
    const addressLine = address.line || '';
    if (!addressLine) return;
    lastAddressRef.current = addressLine;
    const activeUpdates: Record<string, any> = {
      'location.addressLine': addressLine,
      'location.village': firestore.FieldValue.delete(),
      'location.district': firestore.FieldValue.delete(),
      'location.state': firestore.FieldValue.delete(),
      'location.postcode': firestore.FieldValue.delete(),
    };
    const userUpdates: Record<string, any> = {
      'lastLocation.addressLine': addressLine,
      'lastLocation.village': firestore.FieldValue.delete(),
      'lastLocation.district': firestore.FieldValue.delete(),
      'lastLocation.state': firestore.FieldValue.delete(),
      'lastLocation.postcode': firestore.FieldValue.delete(),
    };
    await Promise.all([
      updateOrSet(activeTimerDoc(uid), activeUpdates),
      updateOrSet(userDoc(uid), userUpdates),
    ]);
  }

  async function startTimer() {
    if (!uid) return;
    const permissionOk = await ensureLocationPermission();
    if (!permissionOk) {
      Alert.alert('Location required', 'Please allow location access to start tracking.');
      return;
    }
    const servicesOk = await ensureLocationServicesEnabled();
    if (!servicesOk) {
      Alert.alert(
        'Location needed',
        'Please turn on Location (GPS). If you do not see a system popup, enable Location from Quick Settings.',
      );
      return;
    }
    let firstFix: LocationFix;
    try {
      firstFix = await getCurrentLocationFix();
    } catch (e: any) {
      const code = e?.code as number | undefined;
      const isLocationOff = code === 2;
      Alert.alert(
        'Location needed',
        isLocationOff
          ? 'Please turn on Location (GPS) to start tracking.'
          : e?.message ?? 'Unable to fetch your location. Please enable GPS and try again.',
      );
      return;
    }

    const userName = profile?.name || firebaseUser?.displayName || 'User';
    const startMs = Date.now();
    await activeTimerDoc(uid).set(
      compactDeep({
        uid,
        userName,
        startMs,
        status: 'running',
        startedAt: firestore.FieldValue.serverTimestamp(),
      }) as any,
    );
    await writeLocation(firstFix, {forceAddress: true});

    await activityLogsCol().add(
      compactDeep({
        uid,
        userName,
        type: 'TIMER_STARTED',
        createdAt: firestore.FieldValue.serverTimestamp(),
        meta: {startMs},
      }),
    );
    setNotice('Timer started. Location updates every 5 seconds.');
  }

  async function stopTimer() {
    if (!uid || !activeTimer) return;
    if (locationWatchId.current != null) {
      stopLocationPolling(locationWatchId.current);
      locationWatchId.current = null;
    }
    try {
      const fix = await getCurrentLocationFix(5000);
      await writeLocation(fix);
    } catch {
      // ignore final location errors
    }
    const userName = activeTimer.userName;
    const endMs = Date.now();
    const startMs = Number(activeTimer.startMs);
    const durationSec = Number.isFinite(startMs)
      ? Math.max(0, Math.floor((endMs - startMs) / 1000))
      : 0;

    await timerSessionsCol().add(
      compactDeep({
        uid,
        userName,
        startMs: Number.isFinite(startMs) ? startMs : endMs,
        endMs,
        durationSec,
        startedAt: activeTimer.startedAt ?? firestore.FieldValue.serverTimestamp(),
        endedAt: firestore.FieldValue.serverTimestamp(),
      } as any),
    );

    await activityLogsCol().add(
      compactDeep({
        uid,
        userName,
        type: 'TIMER_STOPPED',
        createdAt: firestore.FieldValue.serverTimestamp(),
        meta: {startMs: activeTimer.startMs, endMs, durationSec},
      }),
    );

    await activeTimerDoc(uid).delete();
    if (locationWatchId.current != null) {
      stopLocationPolling(locationWatchId.current);
      locationWatchId.current = null;
    }
    setNotice(`Timer stopped. Total tracked: ${formatHms(durationSec)}.`);
  }

  async function killTimer() {
    if (!uid || !activeTimer) return;
    const userName = activeTimer.userName;
    await activityLogsCol().add(
      compactDeep({
        uid,
        userName,
        type: 'TIMER_KILLED',
        createdAt: firestore.FieldValue.serverTimestamp(),
        meta: {startMs: activeTimer.startMs},
      }),
    );
    await activeTimerDoc(uid).delete();
    if (locationWatchId.current != null) {
      stopLocationPolling(locationWatchId.current);
      locationWatchId.current = null;
    }
    await stopTimerForegroundService();
    setNotice('Timer killed. No time was saved.');
  }

  return (
    <Screen>
      <Text style={styles.greeting}>{greeting}</Text>
      <Text style={styles.sub}>Your timer</Text>

      <View style={styles.card}>
        {!!notice && <Text style={styles.notice}>{notice}</Text>}
        <Text style={styles.status}>{activeTimer ? 'Running' : 'Stopped'}</Text>
        <Text style={styles.time}>{activeTimer ? formatHms(elapsedSec) : '00:00:00'}</Text>
      </View>

      <View style={styles.actionRow}>
        <Button
          title={busy ? 'Please wait…' : activeTimer ? 'Stop' : 'Start'}
          variant={activeTimer ? 'danger' : 'primary'}
          disabled={busy}
          left={<Feather name={activeTimer ? 'square' : 'play'} size={18} color="#fff" />}
          style={{flex: 1}}
          onPress={async () => {
            setBusyAction(activeTimer ? 'stop' : 'start');
            setBusy(true);
            try {
              if (activeTimer) {
                await stopTimer();
                await stopTimerForegroundService();
              } else {
                await startTimer();
              }
            } catch (e: any) {
              Alert.alert('Error', e?.message ?? 'Failed to update timer');
            } finally {
              setBusyAction(null);
              setBusy(false);
            }
          }}
        />
        {activeTimer && (
          <Pressable
            style={[styles.killButton, busy && {opacity: 0.6}]}
            disabled={busy}
            onPress={async () => {
              setBusyAction('kill');
              setBusy(true);
              try {
                await killTimer();
              } catch (e: any) {
                Alert.alert('Error', e?.message ?? 'Failed to kill timer');
              } finally {
                setBusyAction(null);
                setBusy(false);
              }
            }}>
            <Feather name="x-circle" size={18} color="#fff" />
          </Pressable>
        )}
      </View>

      <Modal transparent visible={busy} animationType="fade">
        <View style={styles.busyBackdrop}>
          <View style={styles.busyCard}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.busyTitle}>
              {busyAction === 'start'
                ? 'Starting…'
                : busyAction === 'stop'
                  ? 'Stopping…'
                  : busyAction === 'kill'
                    ? 'Ending…'
                    : 'Please wait…'}
            </Text>
            <Text style={styles.busyText}>Updating timer and location.</Text>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  greeting: {fontSize: 22, fontWeight: '900', color: colors.text},
  sub: {marginTop: 8, color: colors.muted},
  card: {
    marginTop: 12,
    borderRadius: 16,
    padding: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  notice: {color: '#bae6fd', marginBottom: 10, fontSize: 13, lineHeight: 18},
  status: {color: '#cbd5e1', fontSize: 14},
  time: {color: colors.text, fontSize: 34, fontWeight: '900', marginTop: 8},
  actionRow: {flexDirection: 'row', alignItems: 'center', marginTop: 14},
  killButton: {
    marginLeft: 10,
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: colors.border,
  },
  busyBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  busyCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 16,
    padding: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  busyTitle: {marginTop: 12, color: colors.text, fontWeight: '800', fontSize: 16},
  busyText: {marginTop: 6, color: colors.muted, fontSize: 12},
});
