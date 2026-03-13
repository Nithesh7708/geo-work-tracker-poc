import messaging from '@react-native-firebase/messaging';
import firestore from '@react-native-firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Platform} from 'react-native';

import {userTokensCol} from '../firebase/firestoreRefs';

const DEVICE_ID_KEY = 'device_id_v1';

async function getDeviceId() {
  let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = `${Platform.OS}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    await AsyncStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

function getDeviceName() {
  const constants: any = Platform.constants ?? {};
  const brand = constants.Brand || constants.brand || constants.manufacturer;
  const model =
    constants.Model || constants.model || constants.modelName || constants.deviceName;
  const name = [brand, model].filter(Boolean).join(' ').trim();
  return name || `${Platform.OS} ${Platform.Version}`;
}

export async function registerFcmToken(uid: string) {
  await messaging().registerDeviceForRemoteMessages();
  const token = await messaging().getToken();
  if (!token) return;
  const deviceId = await getDeviceId();
  const deviceName = getDeviceName();
  await userTokensCol(uid).doc(token).set({
    token,
    deviceId,
    deviceName,
    platform: Platform.OS,
    createdAt: firestore.FieldValue.serverTimestamp(),
  });
}

export async function clearFcmTokens(uid: string) {
  try {
    await messaging().registerDeviceForRemoteMessages();
  } catch {
    // ignore
  }

  try {
    const token = await messaging().getToken();
    if (token) {
      await userTokensCol(uid).doc(token).delete();
    }
  } catch {
    // ignore
  }

  const snap = await userTokensCol(uid).get();
  if (!snap.empty) {
    const batch = firestore().batch();
    snap.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
  }

  try {
    await messaging().deleteToken();
  } catch {
    // ignore
  }
}

export function listenForTokenRefresh(uid: string) {
  return messaging().onTokenRefresh(async token => {
    const deviceId = await getDeviceId();
    const deviceName = getDeviceName();
    await userTokensCol(uid).doc(token).set({
      token,
      deviceId,
      deviceName,
      platform: Platform.OS,
      createdAt: firestore.FieldValue.serverTimestamp(),
    });
  });
}
