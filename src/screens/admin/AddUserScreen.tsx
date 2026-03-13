import React, {useState} from 'react';
import {Alert, Pressable, StyleSheet, Text, View} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';
import functions from '@react-native-firebase/functions';
import {useNavigation} from '@react-navigation/native';

import {Button, Field, Screen} from '../../ui/components';
import {colors} from '../../ui/navTheme';

export function AddUserScreen() {
  const navigation = useNavigation();
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [creating, setCreating] = useState(false);

  async function createUser() {
    setCreating(true);
    try {
      const callable = functions().httpsCallable('adminCreateUser');
      const res = await callable({
        name: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        role: 'user',
      });
      Alert.alert('Created', `User created: ${(res.data as any)?.uid ?? ''}`);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to create user');
    } finally {
      setCreating(false);
    }
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={styles.backBtn}>
          <Feather name="chevron-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Add user</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>User details</Text>
        <Field label="Name" value={newName} onChangeText={setNewName} autoCapitalize="words" />
        <Field label="Email" value={newEmail} onChangeText={setNewEmail} />
        <Field
          label="Temporary password"
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
        />
        <Button
          title={creating ? 'Creating…' : 'Create User'}
          disabled={creating || !newName || !newEmail || !newPassword}
          left={<Feather name="user-plus" size={18} color="#fff" />}
          onPress={createUser}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {flexDirection: 'row', alignItems: 'center', marginTop: 6},
  backBtn: {paddingRight: 6},
  title: {fontSize: 20, fontWeight: '900', color: colors.text},
  card: {
    borderRadius: 16,
    padding: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 14,
  },
  section: {marginTop: 2, color: colors.muted, fontWeight: '800'},
});
