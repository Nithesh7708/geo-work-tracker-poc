import React, {useState} from 'react';
import {Alert, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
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
  const [role, setRole] = useState<'user' | 'admin'>('user');
  const [creating, setCreating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function createUser() {
    setCreating(true);
    try {
      const callable = functions().httpsCallable('adminCreateUser');
      const res = await callable({
        name: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        role,
      });
      Alert.alert('Created', `User created: ${(res.data as any)?.uid ?? ''}`);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
    } catch (e: any) {
      const message = [
        e?.code ? `Code: ${e.code}` : '',
        e?.message ?? '',
        e?.details ? `Details: ${JSON.stringify(e.details)}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      Alert.alert('Error', message || 'Failed to create user');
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
        <View style={{marginTop: 12}}>
          <Text style={styles.label}>Temporary password</Text>
          <View style={styles.passwordRow}>
            <TextInput
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry={!showPassword}
              style={[styles.input, {flex: 1}]}
            />
            <Pressable
              onPress={() => setShowPassword(prev => !prev)}
              style={styles.eyeBtn}
              hitSlop={10}>
              <Feather
                name={showPassword ? 'eye-off' : 'eye'}
                size={16}
                color={colors.text}
              />
            </Pressable>
          </View>
        </View>
        <Text style={styles.label}>Role</Text>
        <View style={styles.roleRow}>
          <Pressable
            style={[styles.roleBtn, role === 'user' && styles.roleBtnActive]}
            onPress={() => setRole('user')}>
            <Feather name="user" size={14} color={role === 'user' ? '#0f172a' : colors.text} />
            <Text style={[styles.roleText, role === 'user' && styles.roleTextActive]}>User</Text>
          </Pressable>
          <Pressable
            style={[styles.roleBtn, role === 'admin' && styles.roleBtnActive]}
            onPress={() => setRole('admin')}>
            <Feather name="shield" size={14} color={role === 'admin' ? '#0f172a' : colors.text} />
            <Text style={[styles.roleText, role === 'admin' && styles.roleTextActive]}>Admin</Text>
          </Pressable>
        </View>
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
  label: {fontSize: 12, color: colors.muted, marginTop: 12, marginBottom: 6},
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    backgroundColor: colors.card,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
  },
  eyeBtn: {
    marginLeft: 8,
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  roleRow: {flexDirection: 'row'},
  roleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 10,
  },
  roleBtnActive: {backgroundColor: colors.primary, borderColor: colors.primary},
  roleText: {marginLeft: 6, color: colors.text, fontWeight: '700'},
  roleTextActive: {color: '#0f172a'},
});
