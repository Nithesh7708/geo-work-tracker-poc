import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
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
import {Screen, Title, Body} from '../../ui/components';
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
  const [locationPrompt, setLocationPrompt] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: 'permission' | 'services';
  }>({
    visible: false,
    title: '',
    message: '',
    type: 'permission',
  });
  const locationWatchId = useRef<ReturnType<typeof setInterval> | null>(null);
  const didPromptLocation = useRef(false);
  const lastAddressRef = useRef<string | null>(null);
  
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const blinkAnim = useRef(new Animated.Value(1)).current;
  
  const greetOpacity = useRef(new Animated.Value(0)).current;
  const greetTranslate = useRef(new Animated.Value(6)).current;
  const pressScale = useRef(new Animated.Value(1)).current;
  const {width} = useWindowDimensions();

  useEffect(() => {
    if (activeTimer) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {toValue: 1.15, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true}),
          Animated.timing(pulseAnim, {toValue: 1, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true}),
        ])
      ).start();

      Animated.loop(
        Animated.sequence([
          Animated.timing(blinkAnim, {toValue: 0.3, duration: 800, useNativeDriver: true}),
          Animated.timing(blinkAnim, {toValue: 1, duration: 800, useNativeDriver: true}),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
      blinkAnim.setValue(1);
    }
  }, [!!activeTimer]);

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

  const showLocationPrompt = (type: 'permission' | 'services', message?: string) => {
    const title =
      type === 'permission' ? 'Location Permission Required' : 'Turn On Location Services';
    const fallbackMessage =
      type === 'permission'
        ? 'Please allow location access so we can track your work time accurately.'
        : 'Location (GPS) is turned off. Please enable it to start tracking.';
    setLocationPrompt({
      visible: true,
      title,
      message: message ?? fallbackMessage,
      type,
    });
  };

  const openLocationSettings = async (type: 'permission' | 'services') => {
    if (Platform.OS === 'android' && type === 'services') {
      await Linking.openURL('android.settings.LOCATION_SOURCE_SETTINGS');
      return;
    }
    await Linking.openSettings();
  };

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
      showLocationPrompt('permission');
      return;
    }
    const servicesOk = await ensureLocationServicesEnabled();
    if (!servicesOk) {
      showLocationPrompt(
        'services',
        'Please turn on Location (GPS). If you do not see a system popup, enable it in Settings.',
      );
      return;
    }
    let firstFix: LocationFix;
    try {
      firstFix = await getCurrentLocationFix();
    } catch (e: any) {
      const code = e?.code as number | undefined;
      const isLocationOff = code === 2;
      showLocationPrompt(
        'services',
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

  const onPressIn = () => {
    Animated.timing(pressScale, {toValue: 0.96, duration: 120, useNativeDriver: true}).start();
  };
  const onPressOut = () => {
    Animated.timing(pressScale, {toValue: 1, duration: 120, useNativeDriver: true}).start();
  };

  const userNameDisplay = profile?.name || firebaseUser?.displayName || 'there';

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Title>Hi, {userNameDisplay}!</Title>
          <Body>Ready to track your progress today?</Body>
        </View>

        <View style={styles.centerSection}>
          {showGreeting && (
            <Animated.View
              style={[
                styles.greetingBubble,
                {opacity: greetOpacity, transform: [{translateY: greetTranslate}]},
              ]}>
              <Text style={styles.greetingText}>👋 Great! Your time has started.</Text>
            </Animated.View>
          )}

          <View style={styles.pulseContainer}>
            {activeTimer && (
              <Animated.View 
                style={[
                  styles.pulseCircle, 
                  {transform: [{scale: pulseAnim}]}
                ]} 
              />
            )}
            
            <View style={[styles.hubCard, activeTimer && styles.hubCardActive]}>
              <View style={styles.statusRow}>
                <Animated.View 
                  style={[
                    styles.liveDot, 
                    {opacity: blinkAnim, backgroundColor: activeTimer ? '#4ade80' : colors.muted}
                  ]} 
                />
                <Text style={styles.statusText}>
                  {activeTimer ? 'TRACKING LIVE' : 'SYSTEM IDLE'}
                </Text>
              </View>

              <Text style={styles.timeText}>
                {activeTimer ? formatHms(elapsedSec) : '00:00:00'}
              </Text>

              {!!notice && (
                <View style={styles.noticeWrap}>
                  <Text style={styles.notice}>{notice}</Text>
                </View>
              )}
            </View>
          </View>

          <Animated.View style={{transform: [{scale: pressScale}], width: '100%', marginTop: 30}}>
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
              <Feather name={activeTimer ? 'square' : 'play'} size={20} color="#0f172a" />
              <Text style={styles.toggleText}>
                {activeTimer ? 'Stop Tracking' : 'Start Working'}
              </Text>
            </Pressable>
          </Animated.View>

          {activeTimer && (
            <Pressable
              disabled={busy}
              style={styles.killBtn}
              onPress={() => {
                Alert.alert('Cancel Session?', 'This will discard current time and stop tracking.', [
                  {text: 'No', style: 'cancel'},
                  {
                    text: 'Yes, Cancel',
                    style: 'destructive',
                    onPress: async () => {
                      setBusyAction('kill');
                      setBusy(true);
                      try {
                        await killTimer();
                      } finally {
                        setBusyAction(null);
                        setBusy(false);
                      }
                    },
                  },
                ]);
              }}>
              <Text style={styles.killBtnText}>Discard current session</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={styles.statIconWrap}>
              <Feather name="map-pin" size={16} color={colors.primary} />
            </View>
            <View style={styles.statInfo}>
              <Text style={styles.statLabel}>Last Location</Text>
              <Text style={styles.statValue} numberOfLines={2}>
                {activeTimer?.location?.addressLine || profile?.lastLocation?.addressLine || 'Searching...'}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal transparent visible={busy} animationType="fade">
        <View style={styles.busyBackdrop}>
          <View style={styles.busyCard}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.busyTitle}>
              {busyAction === 'start'
                ? 'Initializing…'
                : busyAction === 'stop'
                  ? 'Finalizing…'
                  : busyAction === 'kill'
                    ? 'Discarding…'
                    : 'Please wait…'}
            </Text>
            <Text style={styles.busyText}>Updating timer and location records.</Text>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={locationPrompt.visible} animationType="fade">
        <View style={styles.permissionBackdrop}>
          <View style={styles.permissionCard}>
            <View style={styles.permissionIcon}>
              <Feather
                name={locationPrompt.type === 'permission' ? 'lock' : 'navigation'}
                size={22}
                color={colors.primary}
              />
            </View>
            <Text style={styles.permissionTitle}>{locationPrompt.title}</Text>
            <Text style={styles.permissionMessage}>{locationPrompt.message}</Text>
            <View style={styles.permissionActions}>
              <Pressable
                onPress={() => setLocationPrompt(prev => ({...prev, visible: false}))}
                style={[styles.permissionBtn, styles.permissionBtnGhost]}>
                <Text style={styles.permissionBtnGhostText}>Close</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  setLocationPrompt(prev => ({...prev, visible: false}));
                  try {
                    await openLocationSettings(locationPrompt.type);
                  } catch {
                    // ignore settings errors
                  }
                }}
                style={[styles.permissionBtn, styles.permissionBtnPrimary]}>
                <Text style={styles.permissionBtnPrimaryText}>Open Settings</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scrollContent: {flexGrow: 1, paddingBottom: 40},
  header: {marginTop: 10, marginBottom: 30},
  centerSection: {alignItems: 'center', justifyContent: 'center', marginBottom: 40},
  greetingBubble: {
    position: 'absolute',
    top: -40,
    zIndex: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(148,163,184,0.12)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  greetingText: {color: colors.text, fontWeight: '700'},
  pulseContainer: {
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseCircle: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(96,165,250,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(96,165,250,0.3)',
  },
  hubCard: {
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 10,
  },
  hubCardActive: {
    borderColor: colors.primary,
    backgroundColor: '#0f172a',
    shadowColor: colors.primary,
    shadowOpacity: 0.4,
    shadowRadius: 20,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15,23,42,0.8)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    color: colors.text,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  timeText: {
    color: colors.text,
    fontSize: 42,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  noticeWrap: {
    position: 'absolute',
    bottom: 24,
    paddingHorizontal: 20,
  },
  notice: {
    color: colors.muted,
    fontSize: 10,
    textAlign: 'center',
    lineHeight: 14,
  },
  toggleBtn: {
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  toggleBtnStart: {backgroundColor: colors.primary, borderColor: colors.primary},
  toggleBtnStop: {backgroundColor: '#f59e0b', borderColor: '#f59e0b'},
  toggleText: {color: '#0f172a', fontWeight: '900', fontSize: 18},
  killBtn: {marginTop: 20, padding: 10},
  killBtnText: {color: colors.muted, fontSize: 13, textDecorationLine: 'underline'},
  statsRow: {marginTop: 10},
  statCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(96,165,250,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  statInfo: {flex: 1},
  statLabel: {color: colors.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5},
  statValue: {color: colors.text, fontSize: 13, fontWeight: '600', marginTop: 2},
  busyBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  busyCard: {
    width: '100%',
    maxWidth: 300,
    borderRadius: 24,
    padding: 24,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  busyTitle: {marginTop: 16, color: colors.text, fontWeight: '800', fontSize: 18},
  busyText: {marginTop: 8, color: colors.muted, fontSize: 13, textAlign: 'center'},
  permissionBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  permissionCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  permissionIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(96,165,250,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  permissionTitle: {color: colors.text, fontSize: 18, fontWeight: '800', textAlign: 'center'},
  permissionMessage: {
    marginTop: 8,
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  permissionActions: {
    marginTop: 18,
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  permissionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  permissionBtnGhost: {borderColor: colors.border, backgroundColor: 'transparent'},
  permissionBtnGhostText: {color: colors.text, fontWeight: '700'},
  permissionBtnPrimary: {borderColor: colors.primary, backgroundColor: colors.primary},
  permissionBtnPrimaryText: {color: '#0f172a', fontWeight: '800'},
});
