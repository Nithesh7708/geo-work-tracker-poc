import React from 'react';
import {Alert} from 'react-native';

import {Body, Button, Screen, Title} from '../ui/components';
import {signOut} from '../firebase/authApi';

export function BlockedScreen() {
  return (
    <Screen>
      <Title>Access unavailable</Title>
      <Body>Your profile is missing or inactive. Ask an admin to onboard/activate your account.</Body>
      <Button
        title="Sign out"
        variant="secondary"
        onPress={async () => {
          try {
            await signOut();
          } catch (e: any) {
            Alert.alert('Error', e?.message ?? 'Failed to sign out');
          }
        }}
      />
    </Screen>
  );
}

