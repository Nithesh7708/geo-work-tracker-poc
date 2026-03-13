import {onCall, HttpsError} from 'firebase-functions/v2/https';
import {onDocumentCreated} from 'firebase-functions/v2/firestore';
import * as admin from 'firebase-admin';

admin.initializeApp();

const db = admin.firestore();

type UserRole = 'admin' | 'user';

function requireAuth(request: {auth?: {uid: string} | null}) {
  if (!request.auth?.uid) throw new HttpsError('unauthenticated', 'Sign in required.');
  return request.auth.uid;
}

async function requireAdmin(uid: string) {
  const snap = await db.collection('users').doc(uid).get();
  const role = snap.get('role') as UserRole | undefined;
  if (role !== 'admin') throw new HttpsError('permission-denied', 'Admin only.');
}

export const adminCreateUser = onCall(async request => {
  const callerUid = requireAuth(request);
  await requireAdmin(callerUid);

  const {name, email, password, role} = request.data as {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  };

  if (!name || !email || !password) throw new HttpsError('invalid-argument', 'Missing fields.');
  if (role !== 'user' && role !== 'admin') throw new HttpsError('invalid-argument', 'Invalid role.');

  const user = await admin.auth().createUser({
    displayName: name,
    email,
    password,
  });

  await db.collection('users').doc(user.uid).set({
    name,
    email,
    role,
    active: true,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    createdBy: callerUid,
  });

  return {uid: user.uid};
});

export const adminDeleteUser = onCall(async request => {
  const callerUid = requireAuth(request);
  await requireAdmin(callerUid);

  const {uid} = request.data as {uid: string};
  if (!uid) throw new HttpsError('invalid-argument', 'Missing uid.');
  if (uid === callerUid) throw new HttpsError('failed-precondition', 'Cannot delete yourself.');

  await admin.auth().deleteUser(uid);

  const userRef = db.collection('users').doc(uid);
  const tokensSnap = await userRef.collection('fcmTokens').get();
  const batch = db.batch();
  tokensSnap.forEach(t => batch.delete(t.ref));
  batch.delete(userRef);
  batch.delete(db.collection('activeTimers').doc(uid));
  await batch.commit();

  return {ok: true};
});

export const seedCurrentUserAsAdmin = onCall(async request => {
  const uid = requireAuth(request);
  const existingAdmins = await db
    .collection('users')
    .where('role', '==', 'admin')
    .where('active', '==', true)
    .limit(1)
    .get();
  if (!existingAdmins.empty) {
    throw new HttpsError(
      'permission-denied',
      'Admin already exists. Seeding is disabled.'
    );
  }
  const authUser = await admin.auth().getUser(uid);
  await db.collection('users').doc(uid).set(
    {
      name: authUser.displayName ?? 'Admin',
      email: authUser.email ?? '',
      role: 'admin',
      active: true,
      seededAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    {merge: true}
  );
  return {ok: true};
});

export const notifyAdminsOnTimerEvents = onDocumentCreated(
  'activityLogs/{logId}',
  async event => {
    const data = event.data?.data() as any;
    if (!data) return;
    const type = data.type as string;
    if (type !== 'TIMER_STARTED' && type !== 'TIMER_STOPPED') return;

    const userName = (data.userName as string) || 'User';
    const meta = data.meta ?? {};
    const durationSec = Number(meta.durationSec ?? 0);

    const title = type === 'TIMER_STARTED' ? 'Timer started' : 'Timer stopped';
    const body =
      type === 'TIMER_STARTED'
        ? `${userName} started tracking time.`
        : `${userName} stopped tracking. Total: ${formatHms(durationSec)}.`;

    const adminsSnap = await db
      .collection('users')
      .where('role', '==', 'admin')
      .where('active', '==', true)
      .get();

    const tokens: string[] = [];
    for (const adminDoc of adminsSnap.docs) {
      const tokensSnap = await adminDoc.ref.collection('fcmTokens').get();
      tokensSnap.forEach(t => tokens.push(t.id));
    }

    if (tokens.length === 0) return;

    await admin.messaging().sendEachForMulticast({
      tokens,
      notification: {title, body},
      data: {type},
      android: {priority: 'high', notification: {clickAction: 'OPEN_APP'}},
      apns: {headers: {'apns-priority': '10'}},
    });
  }
);

function formatHms(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}
