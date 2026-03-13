import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import Feather from 'react-native-vector-icons/Feather';
import {Pressable} from 'react-native';

import {UserDashboardScreen} from '../screens/user/UserDashboardScreen';
import {UserHistoryScreen} from '../screens/user/UserHistoryScreen';
import {colors} from '../ui/navTheme';
import {signOut} from '../firebase/authApi';

export type UserTabParamList = {
  Dashboard: undefined;
  History: undefined;
};

const Tab = createBottomTabNavigator<UserTabParamList>();

export function UserTabs() {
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
          const name = route.name === 'Dashboard' ? 'clock' : 'list';
          return <Feather name={name} size={size ?? 20} color={color} />;
        },
      })}>
      <Tab.Screen name="Dashboard" component={UserDashboardScreen} options={{title: 'Dashboard'}} />
      <Tab.Screen name="History" component={UserHistoryScreen} options={{title: 'History'}} />
    </Tab.Navigator>
  );
}
