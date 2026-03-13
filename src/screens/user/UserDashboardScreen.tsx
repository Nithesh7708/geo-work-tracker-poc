import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import firestore from '@react-native-firebase/firestore';
import Feather from 'react-native-vector-icons/Feather';

import {useAuth} from '../../state/AuthProvider';
import {
  activeTimerDoc,
  activityLogsCol,
  timerSessionsCol,
  userDoc,
} from '../../firebase/firestoreRefs';
import {Screen} from '../../ui/components';
import {colors} from '../../ui/navTheme';
import {formatHms} from '../../services/timeFormat';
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
  const [showGreeting, setShowGreeting] = useState(false);
  const locationWatchId = useRef<ReturnType<typeof setInterval> | null>(null);
  const didPromptLocation = useRef(false);
  const lastAddressRef = useRef<string | null>(null);
  const ringProgress = useRef(new Animated.Value(0)).current;
  const greetOpacity = useRef(new Animated.Value(0)).current;
  const greetTranslate = useRef(new Animated.Value(6)).current;
  const pressScale = useRef(new Animated.Value(1)).current;
  const {width} = useWindowDimensions();
  const ringSize = Math.min(width - 72, 260);
  const ringStroke = 14;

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
    const next = activeTimer ? (elapsedSec % 60) / 60 : 0;
    Animated.timing(ringProgress, {
      toValue: next,
      duration: activeTimer ? 900 : 300,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();
  }, [elapsedSec, activeTimer, ringProgress]);

  const triggerGreeting = () => {
    setShowGreeting(true);
    greetOpacity.setValue(0);
    greetTranslate.setValue(6);
    Animated.sequence([
      Animated.parallel([
        Animated.timing(greetOpacity, {toValue: 1, duration: 280, useNativeDriver: true}),
        Animated.timing(greetTranslate, {toValue: 0, duration: 280, useNativeDriver: true}),
      ]),
      Animated.delay(2400),
      Animated.parallel([
        Animated.timing(greetOpacity, {toValue: 0, duration: 280, useNativeDriver: true}),
        Animated.timing(greetTranslate, {toValue: 6, duration: 280, useNativeDriver: true}),
      ]),
    ]).start(() => {
      setShowGreeting(false);
    });
  };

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
    triggerGreeting();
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

  const rightRotate = ringProgress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['0deg', '180deg', '180deg'],
  });
  const leftRotate = ringProgress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['0deg', '0deg', '180deg'],
  });

  const onPressIn = () => {
    Animated.timing(pressScale, {toValue: 0.96, duration: 120, useNativeDriver: true}).start();
  };
  const onPressOut = () => {
    Animated.timing(pressScale, {toValue: 1, duration: 120, useNativeDriver: true}).start();
  };

  const ringStyle = {
    width: ringSize,
    height: ringSize,
    borderRadius: ringSize / 2,
  };

  return (
    <Screen>
      <View style={styles.centerWrap}>
        {showGreeting && (
          <Animated.View
            style={[
              styles.greetingBubble,
              {opacity: greetOpacity, transform: [{translateY: greetTranslate}]},
            ]}>
            <Text style={styles.greetingText}>👋 Hey! Great! Your time has started.</Text>
          </Animated.View>
        )}

        <View
          style={[
            styles.ringWrap,
            ringStyle,
            activeTimer && styles.ringGlow,
          ]}>
          <View style={[styles.ringTrack, ringStyle, {borderWidth: ringStroke}]} />
          <View style={[styles.ringHalf, {right: 0, width: ringSize / 2, height: ringSize}]}>
            <Animated.View
              style={[
                styles.ringFill,
                ringStyle,
                {borderWidth: ringStroke, borderColor: '#22d3ee', transform: [{rotate: rightRotate}]},
              ]}
            />
          </View>
          <View style={[styles.ringHalf, {left: 0, width: ringSize / 2, height: ringSize}]}>
            <Animated.View
              style={[
                styles.ringFill,
                ringStyle,
                {borderWidth: ringStroke, borderColor: '#4ade80', transform: [{rotate: leftRotate}]},
              ]}
            />
          </View>
          <View style={[styles.ringCenter, {width: ringSize - ringStroke * 2, height: ringSize - ringStroke * 2, borderRadius: (ringSize - ringStroke * 2) / 2}]}>
            <Text style={styles.statusText}>{activeTimer ? 'Timer Running' : 'Timer Stopped'}</Text>
            <Text style={styles.timeText}>{activeTimer ? formatHms(elapsedSec) : '00:00:00'}</Text>
            {!!notice && <Text style={styles.notice}>{notice}</Text>}
          </View>
        </View>

        <Animated.View style={{transform: [{scale: pressScale}], width: '100%'}}>
          <Pressable
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            disabled={busy}
            style={[
              styles.toggleBtn,
              activeTimer ? styles.toggleBtnStop : styles.toggleBtnStart,
              busy && {opacity: 0.7},
            ]}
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
            }}>
            <Feather name={activeTimer ? 'square' : 'play'} size={18} color="#0f172a" />
            <Text style={styles.toggleText}>
              {activeTimer ? 'Stop Time' : 'Start Time'}
            </Text>
          </Pressable>
        </Animated.View>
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
  centerWrap: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  greetingBubble: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(148,163,184,0.12)',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 18,
  },
  greetingText: {color: colors.text, fontWeight: '700'},
  ringWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringGlow: {
    shadowColor: '#22d3ee',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 6,
  },
  ringTrack: {
    position: 'absolute',
    borderColor: 'rgba(148,163,184,0.25)',
  },
  ringHalf: {
    position: 'absolute',
    overflow: 'hidden',
    top: 0,
  },
  ringFill: {
    position: 'absolute',
  },
  ringCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    borderRadius: 999,
    paddingHorizontal: 12,
  },
  statusText: {color: colors.muted, fontSize: 12, letterSpacing: 1.2},
  timeText: {color: colors.text, fontSize: 36, fontWeight: '900', marginTop: 6},
  notice: {color: '#94a3b8', marginTop: 8, fontSize: 12, textAlign: 'center'},
  toggleBtn: {
    marginTop: 22,
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
  },
  toggleBtnStart: {backgroundColor: '#22c55e', borderColor: '#22c55e'},
  toggleBtnStop: {backgroundColor: '#f97316', borderColor: '#f97316'},
  toggleText: {color: '#0f172a', fontWeight: '800', fontSize: 16, marginLeft: 8},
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
