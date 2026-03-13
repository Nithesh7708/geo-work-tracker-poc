import React, {useEffect, useMemo, useState} from 'react';
import {Alert, FlatList, Pressable, StyleSheet, Text, View} from 'react-native';
import functions from '@react-native-firebase/functions';
import Feather from 'react-native-vector-icons/Feather';
import {useNavigation} from '@react-navigation/native';

import {usersCol} from '../../firebase/firestoreRefs';
import {Button, Screen} from '../../ui/components';
import {colors} from '../../ui/navTheme';
import type {UserProfile} from '../../types/models';
import {useAuth} from '../../state/AuthProvider';

export function UserManagementScreen() {
  const navigation = useNavigation();
  const {firebaseUser} = useAuth();
  const [rows, setRows] = useState<UserProfile[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'available' | 'unavailable'>('available');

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
      const message = [
        e?.code ? `Code: ${e.code}` : '',
        e?.message ?? '',
        e?.details ? `Details: ${JSON.stringify(e.details)}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      Alert.alert('Error', message || 'Failed to update user');
    } finally {
      setBusyId(null);
    }
  }

  async function setRole(uid: string, role: 'admin' | 'user') {
    setBusyId(uid);
    try {
      await usersCol().doc(uid).set({role}, {merge: true});
    } catch (e: any) {
      const message = [
        e?.code ? `Code: ${e.code}` : '',
        e?.message ?? '',
        e?.details ? `Details: ${JSON.stringify(e.details)}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      Alert.alert('Error', message || 'Failed to update role');
    } finally {
      setBusyId(null);
    }
  }

  async function deleteUser(uid: string, name: string) {
    setBusyId(uid);
    try {
      const callable = functions().httpsCallable('adminDeleteUser');
      await callable({uid});
      Alert.alert('Deleted', `${name} was removed.`);
    } catch (e: any) {
      const message = [
        e?.code ? `Code: ${e.code}` : '',
        e?.message ?? '',
        e?.details ? `Details: ${JSON.stringify(e.details)}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      Alert.alert('Error', message || 'Failed to delete user');
    } finally {
      setBusyId(null);
    }
  }

  const filteredRows = useMemo(() => {
    return rows.filter(r => (filter === 'available' ? r.active : !r.active));
  }, [rows, filter]);

  return (
    <Screen>
      <View style={styles.headerRow}>
        <Text style={styles.section}>Users</Text>
        <Pressable
          onPress={() => navigation.navigate('AdminAddUser' as never)}
          style={styles.addBtn}>
          <Feather name="user-plus" size={16} color="#0f172a" />
          <Text style={styles.addText}>Add</Text>
        </Pressable>
      </View>
      <View style={styles.filterRowWrap}>
        <View style={styles.filterRow}>
          <Pressable
            style={[styles.filterBtn, filter === 'available' && styles.filterBtnActive]}
            onPress={() => setFilter('available')}>
            <Feather
              name="check-circle"
              size={14}
              color={filter === 'available' ? '#0f172a' : colors.text}
            />
            <Text style={[styles.filterText, filter === 'available' && styles.filterTextActive]}>
              Available
            </Text>
          </Pressable>
          <Pressable
            style={[styles.filterBtn, filter === 'unavailable' && styles.filterBtnActive]}
            onPress={() => setFilter('unavailable')}>
            <Feather
              name="slash"
              size={14}
              color={filter === 'unavailable' ? '#0f172a' : colors.text}
            />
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
            <View style={styles.rowTop}>
              <View style={{flex: 1}}>
                <Text style={styles.h}>
                  {item.name} {item.uid === firebaseUser?.uid ? '· You' : ''} · {item.role}
                </Text>
                <Text style={styles.p}>{item.email}</Text>
              </View>
              <View style={styles.iconRow}>
                <Pressable
                  style={[styles.iconBtn, item.active && styles.iconBtnActive]}
                  disabled={busyId === item.uid || item.uid === firebaseUser?.uid}
                  onPress={() => toggleActive(item.uid, !item.active)}>
                  <Feather
                    name={item.active ? 'toggle-right' : 'toggle-left'}
                    size={16}
                    color={item.active ? '#0f172a' : colors.text}
                  />
                </Pressable>
                <Pressable
                  style={styles.iconBtn}
                  disabled={busyId === item.uid || item.uid === firebaseUser?.uid}
                  onPress={() => setRole(item.uid, item.role === 'admin' ? 'user' : 'admin')}>
                  <Feather
                    name={item.role === 'admin' ? 'user' : 'shield'}
                    size={16}
                    color={colors.text}
                  />
                </Pressable>
                <Pressable
                  style={[styles.iconBtn, styles.iconBtnDanger]}
                  disabled={busyId === item.uid || item.uid === firebaseUser?.uid}
                  onPress={() => {
                    Alert.alert('Delete user', `Delete ${item.name}?`, [
                      {text: 'Cancel', style: 'cancel'},
                      {text: 'Delete', style: 'destructive', onPress: () => deleteUser(item.uid, item.name)},
                    ]);
                  }}>
                  <Feather name="trash-2" size={16} color="#fff" />
                </Pressable>
              </View>
            </View>
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {marginTop: 6, color: colors.muted, fontWeight: '800'},
  headerRow: {marginTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  addText: {marginLeft: 6, color: '#0f172a', fontWeight: '800', fontSize: 12},
  filterRowWrap: {marginTop: 10},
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
    padding: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  h: {color: colors.text, fontWeight: '900', fontSize: 16},
  p: {color: colors.muted, marginTop: 4},
  rowTop: {flexDirection: 'row', alignItems: 'center'},
  iconRow: {flexDirection: 'row', marginLeft: 10},
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginLeft: 6,
  },
  iconBtnActive: {backgroundColor: colors.primary, borderColor: colors.primary},
  iconBtnDanger: {backgroundColor: '#dc2626', borderColor: '#dc2626'},
});
