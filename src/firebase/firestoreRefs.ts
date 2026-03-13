import firestore from '@react-native-firebase/firestore';

export const usersCol = () => firestore().collection('users');
export const userDoc = (uid: string) => usersCol().doc(uid);

export const userTokensCol = (uid: string) =>
  userDoc(uid).collection('fcmTokens');

export const activeTimersCol = () => firestore().collection('activeTimers');
export const activeTimerDoc = (uid: string) => activeTimersCol().doc(uid);

export const timerSessionsCol = () => firestore().collection('timerSessions');
export const activityLogsCol = () => firestore().collection('activityLogs');

