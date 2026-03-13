import React, {useEffect} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import messaging from '@react-native-firebase/messaging';

import {useAuth} from './AuthProvider';
import {
  configurePushNotifications,
  ensureNotificationChannels,
  showAdminAlertNotification,
} from '../services/notifications';
import {requestAppPermissions} from '../services/permissions';
import {listenForTokenRefresh, registerFcmToken} from '../services/fcm';

const FIRST_RUN_KEY = 'first_run_done_v1';

export function BootstrapEffects() {
  const {firebaseUser} = useAuth();

  useEffect(() => {
    configurePushNotifications();
    ensureNotificationChannels();
  }, []);

  useEffect(() => {
    // Show FCM notifications even when app is in foreground.
    const unsub = messaging().onMessage(async remoteMessage => {
      const title = String(remoteMessage.notification?.title ?? 'Notification');
      const body = String(
        remoteMessage.notification?.body ?? remoteMessage.data?.body ?? ''
      );
      if (body) showAdminAlertNotification(title, body);
    });
    return unsub;
  }, []);

  useEffect(() => {
    let unsub: undefined | (() => void);
    (async () => {
      if (!firebaseUser) return;
      await registerFcmToken(firebaseUser.uid);
      unsub = listenForTokenRefresh(firebaseUser.uid);
    })();
    return () => {
      if (unsub) unsub();
    };
  }, [firebaseUser]);

  useEffect(() => {
    (async () => {
      const done = await AsyncStorage.getItem(FIRST_RUN_KEY);
      if (done) return;
      await requestAppPermissions();
      await AsyncStorage.setItem(FIRST_RUN_KEY, '1');
    })();
  }, []);

  return null;
}
