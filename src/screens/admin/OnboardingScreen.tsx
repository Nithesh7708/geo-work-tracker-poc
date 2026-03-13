import React, {useState} from 'react';
import {Alert, StyleSheet, Text, View} from 'react-native';
import functions from '@react-native-firebase/functions';
import Feather from 'react-native-vector-icons/Feather';

import {Body, Button, Screen} from '../../ui/components';
import {colors} from '../../ui/navTheme';

export function OnboardingScreen() {
  const [busy, setBusy] = useState(false);

  return (
    <Screen>
      <View style={styles.card}>
        <Text style={styles.title}>First-time setup</Text>
        <Body>
          Create users from the Users tab. The seed-admin helper is only for initial setup (when no admin
          exists yet).
        </Body>
      </View>

      <Button
        title={busy ? 'Working…' : 'Seed first admin (current user)'}
        variant="secondary"
        left={<Feather name="shield" size={18} color="#fff" />}
        disabled={busy}
        onPress={async () => {
          setBusy(true);
          try {
            const callable = functions().httpsCallable('seedCurrentUserAsAdmin');
            await callable({});
            Alert.alert('Done', 'Current user set to admin (Firestore profile updated).');
          } catch (e: any) {
            Alert.alert('Error', e?.message ?? 'Failed to seed admin');
          } finally {
            setBusy(false);
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {color: colors.text, fontWeight: '900', fontSize: 16},
});
