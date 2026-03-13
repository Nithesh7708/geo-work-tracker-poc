import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Alert, Pressable, StyleSheet, Text, View} from 'react-native';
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
  const [notice, setNotice] = useState<string | null>(null);
  const locationWatchId = useRef<ReturnType<typeof setInterval> | null>(null);
  const didPromptLocation = useRef(false);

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
      setActiveTimer(snap.exists ? (snap.data() as ActiveTimerDoc) : null);
    });
    return unsub;
  }, [uid]);

  useEffect(() => {
    if (!activeTimer) return;
    const id = setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - activeTimer.startMs) / 1000)));
    }, 1000);
    setElapsedSec(Math.max(0, Math.floor((Date.now() - activeTimer.startMs) / 1000)));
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

  async function toFirestoreLocation(fix: LocationFix) {
    const address = await maybeReverseGeocodeAddress(fix).catch(() => null);
    return {
      ...fix,
      ...(address ? {address} : {}),
      updatedAt: firestore.FieldValue.serverTimestamp(),
    };
  }

  async function writeLocation(fix: LocationFix) {
    if (!uid || !activeTimer) return;
    const location = await toFirestoreLocation(fix);
    const payload = {location};
    await Promise.all([
      activeTimerDoc(uid).set(payload, {merge: true}),
      userDoc(uid).set({lastLocation: location}, {merge: true}),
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
      Alert.alert('Location needed', 'Please turn on Location (GPS) to start tracking.');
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
    await activeTimerDoc(uid).set({
      uid,
      userName,
      startMs,
      status: 'running',
      startedAt: firestore.FieldValue.serverTimestamp(),
      location: toFirestoreLocation(firstFix),
    } as any);

    await activityLogsCol().add({
      uid,
      userName,
      type: 'TIMER_STARTED',
      createdAt: firestore.FieldValue.serverTimestamp(),
      meta: {startMs},
    });

    setNotice('Timer started. Location updates every 5 seconds.');
  }

  async function stopTimer() {
    if (!uid || !activeTimer) return;
    const userName = activeTimer.userName;
    const endMs = Date.now();
    const durationSec = Math.max(0, Math.floor((endMs - activeTimer.startMs) / 1000));

    await timerSessionsCol().add({
      uid,
      userName,
      startMs: activeTimer.startMs,
      endMs,
      durationSec,
      startedAt: activeTimer.startedAt ?? firestore.FieldValue.serverTimestamp(),
      endedAt: firestore.FieldValue.serverTimestamp(),
    } as any);

    await activityLogsCol().add({
      uid,
      userName,
      type: 'TIMER_STOPPED',
      createdAt: firestore.FieldValue.serverTimestamp(),
      meta: {startMs: activeTimer.startMs, endMs, durationSec},
    });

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
    await activityLogsCol().add({
      uid,
      userName,
      type: 'TIMER_KILLED',
      createdAt: firestore.FieldValue.serverTimestamp(),
      meta: {startMs: activeTimer.startMs},
    });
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
              setBusy(false);
            }
          }}
        />
        {activeTimer && (
          <Pressable
            style={[styles.killButton, busy && {opacity: 0.6}]}
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              try {
                await killTimer();
              } catch (e: any) {
                Alert.alert('Error', e?.message ?? 'Failed to kill timer');
              } finally {
                setBusy(false);
              }
            }}>
            <Feather name="x-circle" size={18} color="#fff" />
          </Pressable>
        )}
      </View>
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
});
