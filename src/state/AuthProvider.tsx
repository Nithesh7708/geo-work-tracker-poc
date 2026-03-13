import React, {createContext, useContext, useEffect, useMemo, useState} from 'react';
import auth, {FirebaseAuthTypes} from '@react-native-firebase/auth';

import type {UserProfile} from '../types/models';
import {userDoc} from '../firebase/firestoreRefs';

type AuthState = {
  firebaseUser: FirebaseAuthTypes.User | null;
  profile: UserProfile | null;
  loading: boolean;
};

const AuthContext = createContext<AuthState>({
  firebaseUser: null,
  profile: null,
  loading: true,
});

export function AuthProvider({children}: {children: React.ReactNode}) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseAuthTypes.User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(() => {
    const unsubAuth = auth().onAuthStateChanged(user => {
      setFirebaseUser(user);
      setAuthLoading(false);
    });
    return unsubAuth;
  }, []);

  useEffect(() => {
    if (!firebaseUser) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    const unsubProfile = userDoc(firebaseUser.uid).onSnapshot(snap => {
      if (!snap.exists) {
        setProfile(null);
        setProfileLoading(false);
        return;
      }
      const data = snap.data() as Omit<UserProfile, 'uid'>;
      setProfile({uid: firebaseUser.uid, ...data});
      setProfileLoading(false);
    });
    return unsubProfile;
  }, [firebaseUser]);

  const loading = authLoading || profileLoading;
  const value = useMemo(() => ({firebaseUser, profile, loading}), [firebaseUser, profile, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
