import React, {useState} from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import Feather from 'react-native-vector-icons/Feather';
import {ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Text, View} from 'react-native';

import {AdminDashboardScreen} from '../screens/admin/AdminDashboardScreen';
import {AvailabilityScreen} from '../screens/admin/AvailabilityScreen';
import {UserManagementScreen} from '../screens/admin/UserManagementScreen';
import {ActivityLogsScreen} from '../screens/admin/ActivityLogsScreen';
import {colors} from '../ui/navTheme';
import {signOut, stopActiveTimerForLogout} from '../firebase/authApi';
import {useAuth} from '../state/AuthProvider';
import {activeTimerDoc} from '../firebase/firestoreRefs';

export type AdminTabParamList = {
  Dashboard: undefined;
  Availability: undefined;
  Users: undefined;
  Logs: undefined;
};

const Tab = createBottomTabNavigator<AdminTabParamList>();

export function AdminTabs() {
  const {firebaseUser} = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (loggingOut) return;
    const uid = firebaseUser?.uid;
    if (!uid) {
      setLoggingOut(true);
      try {
        await signOut();
      } finally {
        setLoggingOut(false);
      }
      return;
    }

    const activeSnap = await activeTimerDoc(uid).get();
    if (activeSnap.exists) {
      Alert.alert('Timer running', 'Stop the timer before logout?', [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Stop & Logout',
          style: 'destructive',
          onPress: async () => {
            setLoggingOut(true);
            try {
              await stopActiveTimerForLogout(uid);
              await signOut();
            } catch (e: any) {
              Alert.alert(
                'Logout failed',
                e?.message ?? 'Unable to stop timer. Please try again.',
              );
            } finally {
              setLoggingOut(false);
            }
          },
        },
      ]);
      return;
    }
    setLoggingOut(true);
    try {
      await signOut();
    } catch (e: any) {
      Alert.alert(
        'Logout failed',
        e?.message ?? 'Unable to clear notification tokens. Please try again.',
      );
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      <Tab.Navigator
        screenOptions={({route}) => ({
          headerShown: true,
          headerStyle: {backgroundColor: colors.bg},
          headerTintColor: colors.text,
          headerTitleStyle: {color: colors.text, fontWeight: '800'},
          headerShadowVisible: false,
          headerRight: () => (
            <Pressable onPress={handleLogout} hitSlop={10} style={{marginRight: 14}}>
              <Feather name="log-out" size={20} color={colors.text} />
            </Pressable>
          ),
          tabBarStyle: {
            backgroundColor: colors.bg,
            borderTopColor: colors.border,
            height: 64,
            paddingTop: 8,
            paddingBottom: 10,
          },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarLabelStyle: {fontSize: 12, fontWeight: '700'},
          tabBarIcon: ({color, size}) => {
            const name =
              route.name === 'Dashboard'
                ? 'grid'
                : route.name === 'Availability'
                  ? 'map-pin'
                  : route.name === 'Users'
                  ? 'users'
                  : route.name === 'Logs'
                    ? 'activity'
                    : 'grid';
            return <Feather name={name} size={size ?? 20} color={color} />;
          },
        })}>
        <Tab.Screen
          name="Dashboard"
          component={AdminDashboardScreen}
          options={{title: 'Dashboard'}}
        />
        <Tab.Screen
          name="Availability"
          component={AvailabilityScreen}
          options={{title: 'Availability'}}
        />
        <Tab.Screen name="Users" component={UserManagementScreen} options={{title: 'Users'}} />
        <Tab.Screen name="Logs" component={ActivityLogsScreen} options={{title: 'Activity'}} />
      </Tab.Navigator>

      <Modal transparent visible={loggingOut} animationType="fade">
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.title}>Logging out…</Text>
            <Text style={styles.sub}>Removing notification tokens.</Text>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 16,
    padding: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  title: {marginTop: 12, color: colors.text, fontWeight: '800', fontSize: 16},
  sub: {marginTop: 6, color: colors.muted, fontSize: 12},
});
