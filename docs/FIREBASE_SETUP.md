# Firebase Setup

## Enable products

- Authentication → Sign-in method → Email/Password
- Firestore Database
- Cloud Messaging (FCM)
- (Optional) Cloud Functions

## Initial data model

Create user documents in Firestore:

- `users/{uid}`: `{ name, email, role: 'admin'|'user', active: true }`

The app reads this doc after login to decide which portal to open.

## Android config file

Place `google-services.json` at:

- `android/app/google-services.json`

## Bootstrap the first admin

Option A (no deploy): create an admin `users/{uid}` document manually in Firestore for your first login.

Option B (requires deploy): deploy functions, then use the in-app “Seed first admin” button once. It only works when **no active admin exists**.

## Demo credentials (optional)

The login screen includes quick autofill buttons for:

- Admin: `admin@timerapp.demo` / `Timer@1234`
- User: `user@timerapp.demo` / `Timer@1234`

To use them:

1. Create both users in Firebase Authentication (Email/Password).
2. Create their `users/{uid}` documents in Firestore and set roles:
   - Admin user doc: `role: "admin"`
   - Normal user doc: `role: "user"`

### Seed by script (recommended)

Seed script is removed after initial setup in this project. Use manual steps above to create demo users.

## Admin notifications

When a user starts/stops the timer, the app writes to `activityLogs`. The Cloud Function `notifyAdminsOnTimerEvents` sends an FCM notification to every admin device token stored under:

- `users/{adminUid}/fcmTokens/{token}`
