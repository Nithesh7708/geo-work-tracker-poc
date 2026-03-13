import React, {useEffect, useMemo, useState} from 'react';
import {Alert, StyleSheet, Text, View} from 'react-native';
import firestore from '@react-native-firebase/firestore';
import Feather from 'react-native-vector-icons/Feather';

import {useAuth} from '../../state/AuthProvider';
import {activeTimerDoc, activityLogsCol, timerSessionsCol} from '../../firebase/firestoreRefs';
import {Button, Screen} from '../../ui/components';
import {colors} from '../../ui/navTheme';
import {formatHms, greetingForNow} from '../../services/timeFormat';
import {startTimerForegroundService, stopTimerForegroundService} from '../../services/timerForegroundService';

type ActiveTimerDoc = {
  uid: string;
  userName: string;
  startMs: number;
  status: 'running';
  startedAt?: any;
};

export function UserDashboardScreen() {
  const {firebaseUser, profile} = useAuth();
  const uid = firebaseUser?.uid ?? '';

  const [activeTimer, setActiveTimer] = useState<ActiveTimerDoc | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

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

  async function startTimer() {
    if (!uid) return;
    const userName = profile?.name || firebaseUser?.displayName || 'User';
    const startMs = Date.now();
    await activeTimerDoc(uid).set({
      uid,
      userName,
      startMs,
      status: 'running',
      startedAt: firestore.FieldValue.serverTimestamp(),
    } as any);

    await activityLogsCol().add({
      uid,
      userName,
      type: 'TIMER_STARTED',
      createdAt: firestore.FieldValue.serverTimestamp(),
      meta: {startMs},
    });

    setNotice('Timer started. You can close the app — it will keep running.');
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
    setNotice(`Timer stopped. Total tracked: ${formatHms(durationSec)}.`);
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

      <Button
        title={busy ? 'Please wait…' : 'Start'}
        disabled={busy || Boolean(activeTimer)}
        left={<Feather name="play" size={18} color="#fff" />}
        onPress={async () => {
          setBusy(true);
          try {
            await startTimer();
          } catch (e: any) {
            Alert.alert('Error', e?.message ?? 'Failed to start timer');
          } finally {
            setBusy(false);
          }
        }}
      />
      <Button
        title={busy ? 'Please wait…' : 'Stop'}
        variant="danger"
        disabled={busy || !activeTimer}
        left={<Feather name="square" size={18} color="#fff" />}
        onPress={async () => {
          setBusy(true);
          try {
            await stopTimer();
            await stopTimerForegroundService();
          } catch (e: any) {
            Alert.alert('Error', e?.message ?? 'Failed to stop timer');
          } finally {
            setBusy(false);
          }
        }}
      />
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
});
