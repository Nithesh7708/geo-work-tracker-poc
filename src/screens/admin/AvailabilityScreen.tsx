import React, {useEffect, useMemo, useState} from 'react';
import {FlatList, Linking, Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import {activeTimersCol, usersCol} from '../../firebase/firestoreRefs';
import {Screen} from '../../ui/components';
import {colors} from '../../ui/navTheme';

type LocationPoint = {
  lat: number;
  lng: number;
  accuracy?: number;
  altitude?: number;
  heading?: number;
  updatedAtMs?: number;
  address?: {
    line?: string;
    parts?: {
      village?: string;
      district?: string;
      state?: string;
      postcode?: string;
    };
  };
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
  const [selected, setSelected] = useState<UserRow | null>(null);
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

  const filteredRows = useMemo(() => {
    return rows.filter(r =>
      filter === 'available' ? activeIds.has(r.id) : !activeIds.has(r.id),
    );
  }, [rows, filter, activeIds]);

  function formatAddress(user?: UserRow) {
    const loc = user?.lastLocation;
    if (!loc) return 'No location';
    if (loc.address?.line) return loc.address.line;
    if (!Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return 'No location';
    return formatLatLng(user);
  }

  function formatLatLng(user?: UserRow) {
    const loc = user?.lastLocation;
    if (!loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return 'No coords';
    return `${loc.lat.toFixed(6)}, ${loc.lng.toFixed(6)}`;
  }

  function formatAddressParts(user?: UserRow) {
    const parts = user?.lastLocation?.address?.parts;
    if (!parts) return '';
    return [
      parts.village && `Village: ${parts.village}`,
      parts.district && `District: ${parts.district}`,
      parts.state && `State: ${parts.state}`,
      parts.postcode && `PIN: ${parts.postcode}`,
    ]
      .filter(Boolean)
      .join(' · ');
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
                <Pressable style={styles.iconBtn} onPress={() => setSelected(item)}>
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

      <Modal transparent visible={!!selected} animationType="fade" onRequestClose={() => setSelected(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setSelected(null)}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{selected?.name}</Text>
            <Text style={styles.modalText}>{selected?.email}</Text>
            <View style={styles.modalRow}>
              <Feather name="map-pin" size={16} color={colors.muted} />
              <Text
                style={[
                  styles.modalText,
                  selected && !activeIds.has(selected.id) && styles.modalTextMuted,
                ]}>
                {formatAddress(selected)}
              </Text>
            </View>
            {!!formatAddressParts(selected) && (
              <View style={styles.modalRow}>
                <Feather name="map" size={16} color={colors.muted} />
                <Text
                  style={[
                    styles.modalText,
                    selected && !activeIds.has(selected.id) && styles.modalTextMuted,
                  ]}>
                  {formatAddressParts(selected)}
                </Text>
              </View>
            )}
            <Pressable style={styles.modalBtn} onPress={() => setSelected(null)}>
              <Text style={styles.modalBtnText}>Close</Text>
            </Pressable>
          </View>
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
  modalBtn: {
    marginTop: 12,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  modalBtnText: {color: '#0f172a', fontWeight: '800'},
});
