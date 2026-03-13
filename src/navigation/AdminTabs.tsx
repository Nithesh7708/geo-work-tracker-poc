import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import Feather from 'react-native-vector-icons/Feather';
import {Pressable} from 'react-native';

import {AdminDashboardScreen} from '../screens/admin/AdminDashboardScreen';
import {AvailabilityScreen} from '../screens/admin/AvailabilityScreen';
import {UserManagementScreen} from '../screens/admin/UserManagementScreen';
import {ActivityLogsScreen} from '../screens/admin/ActivityLogsScreen';
import {colors} from '../ui/navTheme';
import {signOut} from '../firebase/authApi';

export type AdminTabParamList = {
  Dashboard: undefined;
  Availability: undefined;
  Users: undefined;
  Logs: undefined;
};

const Tab = createBottomTabNavigator<AdminTabParamList>();

export function AdminTabs() {
  return (
    <Tab.Navigator
      screenOptions={({route}) => ({
        headerShown: true,
        headerStyle: {backgroundColor: colors.bg},
        headerTintColor: colors.text,
        headerTitleStyle: {color: colors.text, fontWeight: '800'},
        headerShadowVisible: false,
        headerRight: () => (
          <Pressable
            onPress={() => {
              void signOut();
            }}
            hitSlop={10}
            style={{marginRight: 14}}>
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
      <Tab.Screen name="Dashboard" component={AdminDashboardScreen} options={{title: 'Dashboard'}} />
      <Tab.Screen
        name="Availability"
        component={AvailabilityScreen}
        options={{title: 'Availability'}}
      />
      <Tab.Screen name="Users" component={UserManagementScreen} options={{title: 'Users'}} />
      <Tab.Screen name="Logs" component={ActivityLogsScreen} options={{title: 'Activity'}} />
    </Tab.Navigator>
  );
}
