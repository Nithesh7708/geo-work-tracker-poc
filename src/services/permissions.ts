import {Linking, PermissionsAndroid, Platform} from 'react-native';
import messaging from '@react-native-firebase/messaging';

export async function requestAppPermissions() {
  await requestNotificationPermission();
}

export async function requestNotificationPermission() {
  if (Platform.OS === 'android') {
    // Android 13+ runtime permission
    const post = (PermissionsAndroid.PERMISSIONS as any).POST_NOTIFICATIONS;
    if (post) {
      await PermissionsAndroid.request(post);
    }
  }
  await messaging().requestPermission();
}

export async function openAppSettings() {
  await Linking.openSettings();
}

