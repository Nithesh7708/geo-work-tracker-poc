import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';

import {activeTimerDoc, activityLogsCol, timerSessionsCol, userDoc} from './firestoreRefs';
import type {UserProfile} from '../types/models';
import {clearFcmTokens} from '../services/fcm';
import {stopTimerForegroundService} from '../services/timerForegroundService';

export async function signInEmailPassword(email: string, password: string) {
  const credential = await auth().signInWithEmailAndPassword(email, password);
  const uid = credential.user.uid;
  await activityLogsCol().add({
    uid,
    userName: credential.user.displayName ?? '',
    type: 'LOGIN',
    createdAt: firestore.FieldValue.serverTimestamp(),
    meta: {email},
  });
  return credential;
}

export async function signOut() {
  const current = auth().currentUser;
  if (current) {
    await clearFcmTokens(current.uid);
    await activityLogsCol().add({
      uid: current.uid,
      userName: current.displayName ?? '',
      type: 'LOGOUT',
      createdAt: firestore.FieldValue.serverTimestamp(),
      meta: {},
    });
  }
  await auth().signOut();
}

export async function stopActiveTimerForLogout(uid: string) {
  const snap = await activeTimerDoc(uid).get();
  if (!snap.exists) return false;
  const data = snap.data() as any;
  const userName = data.userName ?? '';
  const startMs = Number(data.startMs);
  const endMs = Date.now();
  const durationSec = Number.isFinite(startMs)
    ? Math.max(0, Math.floor((endMs - startMs) / 1000))
    : 0;

  await timerSessionsCol().add({
    uid,
    userName,
    startMs: Number.isFinite(startMs) ? startMs : endMs,
    endMs,
    durationSec,
    startedAt: data.startedAt ?? firestore.FieldValue.serverTimestamp(),
    endedAt: firestore.FieldValue.serverTimestamp(),
  });

  await activityLogsCol().add({
    uid,
    userName,
    type: 'TIMER_STOPPED',
    createdAt: firestore.FieldValue.serverTimestamp(),
    meta: {startMs: data.startMs, endMs, durationSec, reason: 'logout'},
  });

  await activeTimerDoc(uid).delete();
  await stopTimerForegroundService();
  return true;
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await userDoc(uid).get();
  if (!snap.exists) return null;
  const data = snap.data() as Omit<UserProfile, 'uid'>;
  return {uid, ...data};
}
