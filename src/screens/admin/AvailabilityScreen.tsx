import React, {useEffect, useMemo, useState} from 'react';
import {FlatList, Linking, Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import {activeTimersCol, userDoc, usersCol} from '../../firebase/firestoreRefs';
import {Screen} from '../../ui/components';
import {colors} from '../../ui/navTheme';

type LocationPoint = {
  lat: number;
  lng: number;
  accuracy?: number;
  altitude?: number;
  heading?: number;
  updatedAtMs?: number;
  addressLine?: string;
};

type UserRow = {
  id: string;
  name: string;
  email: string;
  active: boolean;
  lastLocation?: LocationPoint;
};

export function AvailabilityScreen() {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [filter, setFilter] = useState<'available' | 'unavailable'>('available');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedRemote, setSelectedRemote] = useState<UserRow | null>(null);
  const [activeIds, setActiveIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const unsub = usersCol()
      .orderBy('name', 'asc')
      .onSnapshot(snap => {
        const next: UserRow[] = [];
        snap.forEach(d => {
          const data = d.data() as any;
          next.push({
            id: d.id,
            name: data.name || data.email || 'User',
            email: data.email || '',
            active: data.active !== false,
            lastLocation: data.lastLocation,
          });
        });
        setRows(next);
      });
    return unsub;
  }, []);

  useEffect(() => {
    const unsub = activeTimersCol().onSnapshot(snap => {
      const next = new Set<string>();
      snap.forEach(d => next.add(d.id));
      setActiveIds(next);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setSelectedRemote(null);
      return;
    }
    const unsub = userDoc(selectedId).onSnapshot(snap => {
      if (!snap.exists) {
        setSelectedRemote(null);
        return;
      }
      const data = snap.data() as any;
      setSelectedRemote({
        id: selectedId,
        name: data.name || data.email || 'User',
        email: data.email || '',
        active: data.active !== false,
        lastLocation: data.lastLocation,
      });
    });
    return unsub;
  }, [selectedId]);

  const filteredRows = useMemo(() => {
    return rows.filter(r =>
      filter === 'available' ? activeIds.has(r.id) : !activeIds.has(r.id),
    );
  }, [rows, filter, activeIds]);

  function formatAddress(user?: UserRow) {
    const loc = user?.lastLocation;
    if (!loc) return 'No location';
    if (loc.addressLine) return loc.addressLine;
    if (!Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return 'No location';
    return formatLatLng(user);
  }

  function formatLatLng(user?: UserRow) {
    const loc = user?.lastLocation;
    if (!loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return 'No coords';
    return `${loc.lat.toFixed(6)}, ${loc.lng.toFixed(6)}`;
  }

  return (
    <Screen>
      <View style={styles.headerRow}>
        <Text style={styles.section}>Availability</Text>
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
        keyExtractor={r => r.id}
        contentContainerStyle={{paddingTop: 10}}
        ItemSeparatorComponent={() => <View style={{height: 10}} />}
        renderItem={({item}) => (
          <View style={styles.row}>
            <View style={styles.rowTop}>
              <View style={{flex: 1}}>
                <Text style={styles.h}>{item.name}</Text>
                <Text style={styles.p}>{item.email}</Text>
              </View>
              <View style={styles.iconRow}>
                <Pressable
                  style={styles.iconBtn}
                  onPress={() => {
                    // eslint-disable-next-line no-console
                    console.log('Availability user data', item);
                    setSelectedId(item.id);
                  }}>
                  <Feather name="eye" size={16} color={colors.text} />
                </Pressable>
                <Pressable
                  style={styles.iconBtn}
                  disabled={!item.lastLocation}
                  onPress={() => {
                    const loc = item.lastLocation;
                    if (!loc) return;
                    const query = Number.isFinite(loc.lat) && Number.isFinite(loc.lng)
                      ? `${loc.lat},${loc.lng}`
                      : encodeURIComponent(formatAddress(item));
                    const url = `https://www.google.com/maps/search/?api=1&query=${query}`;
                    void Linking.openURL(url);
                  }}>
                  <Feather name="map" size={16} color={colors.text} />
                </Pressable>
              </View>
            </View>
          </View>
        )}
      />

      <Modal
        transparent
        visible={!!selectedId}
        animationType="fade"
        onRequestClose={() => setSelectedId(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setSelectedId(null)}>
          {(() => {
            const selected = selectedRemote ?? rows.find(r => r.id === selectedId);
            if (!selected) return null;
            return (
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{selected?.name}</Text>
            <Text style={styles.modalText}>{selected?.email}</Text>
            <View style={styles.modalRow}>
              <Feather name="map-pin" size={16} color={colors.muted} />
              <View style={{flex: 1}}>
                <Text style={styles.modalLabel}>Address</Text>
                <Text
                  style={[
                    styles.modalValue,
                    selected && !activeIds.has(selected.id) && styles.modalTextMuted,
                  ]}>
                  {formatAddress(selected)}
                </Text>
              </View>
            </View>
            <Pressable style={styles.modalBtn} onPress={() => setSelectedId(null)}>
              <Text style={styles.modalBtnText}>Close</Text>
            </Pressable>
          </View>
            );
          })()}
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {marginTop: 6, color: colors.muted, fontWeight: '800'},
  headerRow: {marginTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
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
  filterBtnActive: {backgroundColor: colors.primary, borderColor: colors.primary},
  filterText: {marginLeft: 6, color: colors.text, fontSize: 12, fontWeight: '700'},
  filterTextActive: {color: '#0f172a'},
  row: {
    borderRadius: 14,
    padding: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowTop: {flexDirection: 'row', alignItems: 'center'},
  h: {color: colors.text, fontWeight: '900', fontSize: 16},
  p: {color: colors.muted, marginTop: 4},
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalTitle: {color: colors.text, fontSize: 18, fontWeight: '900'},
  modalText: {color: colors.muted, marginTop: 6},
  modalTextMuted: {color: '#94a3b8'},
  modalRow: {flexDirection: 'row', alignItems: 'center', marginTop: 8},
  modalLabel: {color: colors.muted, fontSize: 12, marginLeft: 8},
  modalValue: {color: colors.text, marginLeft: 8, marginTop: 2, lineHeight: 18},
  modalBtn: {
    marginTop: 12,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  modalBtnText: {color: '#0f172a', fontWeight: '800'},
});
