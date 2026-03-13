import React, {useEffect, useMemo, useState} from 'react';
import {Alert, FlatList, Pressable, StyleSheet, Text, View} from 'react-native';
import functions from '@react-native-firebase/functions';
import Feather from 'react-native-vector-icons/Feather';

import {usersCol} from '../../firebase/firestoreRefs';
import {Button, Field, Screen} from '../../ui/components';
import {colors} from '../../ui/navTheme';
import type {UserProfile} from '../../types/models';

export function UserManagementScreen() {
  const [rows, setRows] = useState<UserProfile[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'available' | 'unavailable'>('available');

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const unsub = usersCol()
      .orderBy('name', 'asc')
      .onSnapshot(snap => {
        const next: UserProfile[] = [];
        snap.forEach(d => {
          const data = d.data() as any;
          next.push({
            uid: d.id,
            name: data.name,
            email: data.email,
            role: data.role,
            active: data.active !== false,
          });
        });
        setRows(next);
      });
    return unsub;
  }, []);

  async function toggleActive(uid: string, nextActive: boolean) {
    setBusyId(uid);
    try {
      await usersCol().doc(uid).set({active: nextActive}, {merge: true});
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to update user');
    } finally {
      setBusyId(null);
    }
  }

  async function setRole(uid: string, role: 'admin' | 'user') {
    setBusyId(uid);
    try {
      await usersCol().doc(uid).set({role}, {merge: true});
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to update role');
    } finally {
      setBusyId(null);
    }
  }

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

  const filteredRows = useMemo(() => {
    return rows.filter(r => (filter === 'available' ? r.active : !r.active));
  }, [rows, filter]);

  return (
    <Screen>
      <View style={styles.card}>
        <Text style={styles.section}>Onboard user</Text>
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

      <View style={styles.headerRow}>
        <Text style={styles.section}>Users</Text>
        <View style={styles.filterRow}>
          <Pressable
            style={[styles.filterBtn, filter === 'available' && styles.filterBtnActive]}
            onPress={() => setFilter('available')}>
            <Feather name="check-circle" size={14} color={filter === 'available' ? '#0f172a' : colors.text} />
            <Text style={[styles.filterText, filter === 'available' && styles.filterTextActive]}>
              Available
            </Text>
          </Pressable>
          <Pressable
            style={[styles.filterBtn, filter === 'unavailable' && styles.filterBtnActive]}
            onPress={() => setFilter('unavailable')}>
            <Feather name="slash" size={14} color={filter === 'unavailable' ? '#0f172a' : colors.text} />
            <Text style={[styles.filterText, filter === 'unavailable' && styles.filterTextActive]}>
              Unavailable
            </Text>
          </Pressable>
        </View>
      </View>
      <FlatList
        data={filteredRows}
        keyExtractor={r => r.uid}
        contentContainerStyle={{paddingTop: 10}}
        ItemSeparatorComponent={() => <View style={{height: 10}} />}
        renderItem={({item}) => (
          <View style={styles.row}>
            <Text style={styles.h}>
              {item.name} · {item.role}
            </Text>
            <Text style={styles.p}>{item.email}</Text>
            <View style={{flexDirection: 'row', marginTop: 10}}>
              <View style={{flex: 1}}>
                <Button
                  title={item.active ? 'Deactivate' : 'Activate'}
                  variant={item.active ? 'danger' : 'primary'}
                  disabled={busyId === item.uid}
                  left={
                    <Feather
                      name={item.active ? 'toggle-left' : 'toggle-right'}
                      size={18}
                      color="#fff"
                    />
                  }
                  style={{marginTop: 0}}
                  onPress={() => toggleActive(item.uid, !item.active)}
                />
              </View>
              <View style={{width: 10}} />
              <View style={{flex: 1}}>
                <Button
                  title={item.role === 'admin' ? 'Make user' : 'Make admin'}
                  variant="secondary"
                  disabled={busyId === item.uid}
                  left={
                    <Feather name={item.role === 'admin' ? 'user' : 'shield'} size={18} color="#fff" />
                  }
                  style={{marginTop: 0}}
                  onPress={() => setRole(item.uid, item.role === 'admin' ? 'user' : 'admin')}
                />
              </View>
            </View>
          </View>
        )}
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
    marginTop: 10,
  },
  section: {marginTop: 6, color: colors.muted, fontWeight: '800'},
  headerRow: {marginTop: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  filterRow: {flexDirection: 'row'},
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginLeft: 8,
  },
  filterBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {marginLeft: 6, color: colors.text, fontSize: 12, fontWeight: '700'},
  filterTextActive: {color: '#0f172a'},
  row: {
    borderRadius: 14,
    padding: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  h: {color: colors.text, fontWeight: '900', fontSize: 16},
  p: {color: colors.muted, marginTop: 6},
});
