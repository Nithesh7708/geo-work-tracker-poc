import React, {useEffect, useState} from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import {useAuth} from '../state/AuthProvider';
import {LoginScreen} from '../screens/LoginScreen';
import {UserTabs} from './UserTabs';
import {AdminTabs} from './AdminTabs';
import {BlockedScreen} from '../screens/BlockedScreen';
import {SplashScreen} from '../screens/SplashScreen';
import {navTheme} from '../ui/navTheme';
import {AddUserScreen} from '../screens/admin/AddUserScreen';
import {UserLocationScreen} from '../screens/admin/UserLocationScreen';

export type RootStackParamList = {
  Login: undefined;
  User: undefined;
  Admin: undefined;
  AdminAddUser: undefined;
  AdminUserMap: {uid: string; name: string};
  Blocked: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
  const {firebaseUser, profile, loading} = useAuth();
  const [minSplashDone, setMinSplashDone] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setMinSplashDone(true), 2400);
    return () => clearTimeout(id);
  }, []);

  if (loading || !minSplashDone) return <SplashScreen />;

  const isSignedIn = Boolean(firebaseUser);
  const role = profile?.role;
  const isActive = profile?.active !== false;

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator screenOptions={{headerShown: false}}>
        {!isSignedIn ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : !profile || !isActive ? (
          <Stack.Screen name="Blocked" component={BlockedScreen} />
        ) : role === 'admin' ? (
          <>
            <Stack.Screen name="Admin" component={AdminTabs} />
            <Stack.Screen name="AdminAddUser" component={AddUserScreen} />
            <Stack.Screen name="AdminUserMap" component={UserLocationScreen} />
          </>
        ) : (
          <Stack.Screen name="User" component={UserTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
