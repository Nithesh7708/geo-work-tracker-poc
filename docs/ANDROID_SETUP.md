# Android Setup Notes

Android native project lives in `android/`.

## 1) Firebase

- Place `google-services.json` at `android/app/google-services.json`.
- Apply the Google Services Gradle plugin per `@react-native-firebase/app` docs.

## 2) Permissions (AndroidManifest.xml)

Add (as needed):

- `android.permission.POST_NOTIFICATIONS` (Android 13+)
- `android.permission.FOREGROUND_SERVICE`
- `android.permission.WAKE_LOCK`

If you target Android 14+, you may need a foreground-service type (depends on your implementation/library version).

## 3) Battery optimization

For reliable background execution on many devices, ask users to disable battery optimization for the app (or whitelist it).

## 4) FCM notifications

Admin “timer started/stopped” notifications are sent by Cloud Functions to admin devices that have saved FCM tokens under:

- `users/{uid}/fcmTokens/{token}`
