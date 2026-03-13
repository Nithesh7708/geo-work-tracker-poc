import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';

import {activityLogsCol, userDoc} from './firestoreRefs';
import type {UserProfile} from '../types/models';
import {clearFcmTokens} from '../services/fcm';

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

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await userDoc(uid).get();
  if (!snap.exists) return null;
  const data = snap.data() as Omit<UserProfile, 'uid'>;
  return {uid, ...data};
}
