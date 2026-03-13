import messaging from '@react-native-firebase/messaging';
import firestore from '@react-native-firebase/firestore';
import {Platform} from 'react-native';

import {userTokensCol} from '../firebase/firestoreRefs';

export async function registerFcmToken(uid: string) {
  await messaging().registerDeviceForRemoteMessages();
  const token = await messaging().getToken();
  if (!token) return;
  await userTokensCol(uid).doc(token).set({
    platform: Platform.OS,
    createdAt: firestore.FieldValue.serverTimestamp(),
  });
}

export function listenForTokenRefresh(uid: string) {
  return messaging().onTokenRefresh(async token => {
    await userTokensCol(uid).doc(token).set({
      platform: Platform.OS,
      createdAt: firestore.FieldValue.serverTimestamp(),
    });
  });
}
