import React, {useEffect, useMemo, useState} from 'react';
import {Alert, FlatList, Pressable, StyleSheet, Text, View} from 'react-native';
import functions from '@react-native-firebase/functions';
import Feather from 'react-native-vector-icons/Feather';
import {useNavigation} from '@react-navigation/native';

import {usersCol} from '../../firebase/firestoreRefs';
import {Screen, Title, Body} from '../../ui/components';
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
        <View style={{flex: 1}}>
          <Title>User Directory</Title>
          <Body>Manage team members and access roles.</Body>
        </View>
        <Pressable
          onPress={() => navigation.navigate('AdminAddUser' as never)}
          style={styles.addBtn}>
          <Feather name="plus" size={20} color="#0f172a" />
        </Pressable>
      </View>

      <View style={styles.filterContainer}>
        <Pressable
          style={[styles.filterPill, filter === 'available' && styles.filterPillActive]}
          onPress={() => setFilter('available')}>
          <Text style={[styles.filterPillText, filter === 'available' && styles.filterPillTextActive]}>
            Active Members
          </Text>
        </Pressable>
        <Pressable
          style={[styles.filterPill, filter === 'unavailable' && styles.filterPillActive]}
          onPress={() => setFilter('unavailable')}>
          <Text style={[styles.filterPillText, filter === 'unavailable' && styles.filterPillTextActive]}>
            Inactive
          </Text>
        </Pressable>
      </View>

      <FlatList
        data={filteredRows}
        keyExtractor={r => r.uid}
        contentContainerStyle={{paddingBottom: 40}}
        ItemSeparatorComponent={() => <View style={{height: 12}} />}
        renderItem={({item}) => {
          const isMe = item.uid === firebaseUser?.uid;
          return (
            <View style={styles.row}>
              <View style={styles.rowMain}>
                <View style={styles.avatarWrap}>
                  <Text style={styles.avatarText}>{item.name?.[0] || '?'}</Text>
                </View>
                <View style={{flex: 1}}>
                  <View style={styles.nameRow}>
                    <Text style={styles.nameText} numberOfLines={1}>{item.name}</Text>
                    {isMe && (
                      <View style={styles.meBadge}>
                        <Text style={styles.meBadgeText}>YOU</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.emailText} numberOfLines={1}>{item.email}</Text>
                  
                  <View style={styles.roleBadge}>
                    <Feather name={item.role === 'admin' ? 'shield' : 'user'} size={10} color={colors.primary} />
                    <Text style={styles.roleText}>{item.role.toUpperCase()}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.actionRow}>
                <Pressable
                  style={[styles.actionBtn, item.active && styles.actionBtnActive]}
                  disabled={busyId === item.uid || isMe}
                  onPress={() => toggleActive(item.uid, !item.active)}>
                  <Feather
                    name={item.active ? 'user-check' : 'user-x'}
                    size={16}
                    color={item.active ? colors.primary : colors.muted}
                  />
                  <Text style={[styles.actionBtnText, item.active && {color: colors.primary}]}>
                    {item.active ? 'Active' : 'Enable'}
                  </Text>
                </Pressable>

                <Pressable
                  style={styles.actionBtn}
                  disabled={busyId === item.uid || isMe}
                  onPress={() => setRole(item.uid, item.role === 'admin' ? 'user' : 'admin')}>
                  <Feather
                    name={item.role === 'admin' ? 'arrow-down-circle' : 'arrow-up-circle'}
                    size={16}
                    color={colors.muted}
                  />
                  <Text style={styles.actionBtnText}>
                    {item.role === 'admin' ? 'Demote' : 'Promote'}
                  </Text>
                </Pressable>

                {!isMe && (
                  <Pressable
                    style={[styles.actionBtn, styles.deleteBtn]}
                    disabled={busyId === item.uid}
                    onPress={() => {
                      Alert.alert('Delete user', `Permanently remove ${item.name}?`, [
                        {text: 'Cancel', style: 'cancel'},
                        {text: 'Delete', style: 'destructive', onPress: () => deleteUser(item.uid, item.name)},
                      ]);
                    }}>
                    <Feather name="trash-2" size={16} color="#fca5a5" />
                  </Pressable>
                )}
              </View>
            </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {marginTop: 10, marginBottom: 20, flexDirection: 'row', alignItems: 'center'},
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  filterContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(31,42,68,0.3)',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  filterPillActive: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterPillText: {color: colors.muted, fontSize: 13, fontWeight: '700'},
  filterPillTextActive: {color: colors.text},
  
  row: {
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  rowMain: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(96,165,250,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
    borderWidth: 1,
    borderColor: 'rgba(96,165,250,0.2)',
  },
  avatarText: {color: colors.primary, fontSize: 20, fontWeight: '900'},
  nameRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  nameText: {color: colors.text, fontSize: 16, fontWeight: '800', flexShrink: 1},
  meBadge: {
    backgroundColor: 'rgba(148,163,184,0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  meBadgeText: {color: colors.muted, fontSize: 9, fontWeight: '900'},
  emailText: {color: colors.muted, fontSize: 13, marginTop: 2},
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    backgroundColor: 'rgba(96,165,250,0.05)',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  roleText: {color: colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 0.5},
  
  divider: {height: 1, backgroundColor: colors.border, opacity: 0.5},
  
  actionRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(15,23,42,0.2)',
    padding: 8,
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(31,42,68,0.2)',
  },
  actionBtnActive: {
    backgroundColor: 'rgba(96,165,250,0.08)',
  },
  actionBtnText: {color: colors.muted, fontSize: 12, fontWeight: '700'},
  deleteBtn: {
    flex: 0,
    width: 44,
    backgroundColor: 'rgba(239,68,68,0.1)',
  },
});

