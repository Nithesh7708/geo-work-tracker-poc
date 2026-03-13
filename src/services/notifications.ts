import {Platform} from 'react-native';
import PushNotification, {Importance} from 'react-native-push-notification';
import PushNotificationIOS from '@react-native-community/push-notification-ios';

const TIMER_CHANNEL_ID = 'timer-running';
const ADMIN_CHANNEL_ID = 'admin-events';

let configured = false;

export function configurePushNotifications() {
  if (configured) return;
  configured = true;
  PushNotification.configure({
    onNotification: notification => {
      if (Platform.OS === 'ios') {
        notification.finish(PushNotificationIOS.FetchResult.NoData);
      }
    },
    popInitialNotification: true,
    requestPermissions: false,
  });
}

export function ensureNotificationChannels() {
  if (Platform.OS !== 'android') return;
  PushNotification.createChannel(
    {
      channelId: TIMER_CHANNEL_ID,
      channelName: 'Work Timer',
      importance: Importance.HIGH,
      vibrate: false,
      playSound: false,
    },
    () => {}
  );

  PushNotification.createChannel(
    {
      channelId: ADMIN_CHANNEL_ID,
      channelName: 'Admin Alerts',
      importance: Importance.HIGH,
      vibrate: true,
      playSound: true,
    },
    () => {}
  );
}

export function showOrUpdateTimerNotification(elapsedText: string) {
  PushNotification.localNotification({
    channelId: TIMER_CHANNEL_ID,
    id: '99',
    title: 'Work timer is running',
    message: `${elapsedText} • We are tracking time & location`,
    subText: 'Tap to open',
    ongoing: true,
    autoCancel: false,
    priority: 'high',
    visibility: 'public',
    invokeApp: true,
    onlyAlertOnce: true,
    playSound: false,
    vibrate: false,
  });
}

export function clearTimerNotification() {
  PushNotification.cancelLocalNotification('99');
}

export function showAdminAlertNotification(title: string, message: string) {
  PushNotification.localNotification({
    channelId: ADMIN_CHANNEL_ID,
    title,
    message,
    subText: 'Tap to open',
    priority: 'high',
    visibility: 'public',
    autoCancel: true,
    invokeApp: true,
  });
}
