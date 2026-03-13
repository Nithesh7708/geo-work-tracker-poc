import React, {useEffect, useMemo, useState} from 'react';
import {FlatList, Linking, Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import {activeTimersCol, userDoc, usersCol} from '../../firebase/firestoreRefs';
import {Screen, Title, Body} from '../../ui/components';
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

  return (
    <Screen>
      <View style={styles.headerArea}>
        <Title>Availability</Title>
        <Body>Monitor real-time status of your workforce.</Body>
      </View>

      <View style={styles.filterContainer}>
        <Pressable
          style={[styles.filterPill, filter === 'available' && styles.filterPillActive]}
          onPress={() => setFilter('available')}>
          <Text style={[styles.filterPillText, filter === 'available' && styles.filterPillTextActive]}>
            Available Now ({rows.filter(r => activeIds.has(r.id)).length})
          </Text>
        </Pressable>
        <Pressable
          style={[styles.filterPill, filter === 'unavailable' && styles.filterPillActive]}
          onPress={() => setFilter('unavailable')}>
          <Text style={[styles.filterPillText, filter === 'unavailable' && styles.filterPillTextActive]}>
            Offline
          </Text>
        </Pressable>
      </View>

      <FlatList
        data={filteredRows}
        keyExtractor={r => r.id}
        contentContainerStyle={{paddingBottom: 40}}
        ItemSeparatorComponent={() => <View style={{height: 12}} />}
        renderItem={({item}) => {
          const isAvailable = activeIds.has(item.id);
          return (
            <View style={styles.row}>
              <View style={styles.rowMain}>
                <View style={[styles.statusIndicator, {backgroundColor: isAvailable ? '#4ade80' : colors.muted}]} />
                <View style={{flex: 1}}>
                  <Text style={styles.userName}>{item.name}</Text>
                  <Text style={styles.userEmail}>{item.email}</Text>
                </View>
                <View style={styles.actionRow}>
                  <Pressable
                    style={styles.actionBtn}
                    onPress={() => setSelectedId(item.id)}>
                    <Feather name="info" size={18} color={colors.primary} />
                  </Pressable>
                  <Pressable
                    style={[styles.actionBtn, !item.lastLocation && {opacity: 0.3}]}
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
                    <Feather name="map-pin" size={18} color={colors.primary} />
                  </Pressable>
                </View>
              </View>
              {item.lastLocation?.addressLine && (
                <View style={styles.locationFooter}>
                  <Feather name="map" size={10} color={colors.muted} />
                  <Text style={styles.locationText} numberOfLines={1}>
                    {item.lastLocation.addressLine}
                  </Text>
                </View>
              )}
            </View>
          );
        }}
      />

      <Modal
        transparent
        visible={!!selectedId}
        animationType="slide"
        onRequestClose={() => setSelectedId(null)}>
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalSpacer} onPress={() => setSelectedId(null)} />
          {(() => {
            const selected = selectedRemote ?? rows.find(r => r.id === selectedId);
            if (!selected) return null;
            return (
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <View style={styles.modalHandle} />
                </View>
                
                <View style={styles.modalBody}>
                  <View style={styles.modalTitleRow}>
                    <View style={styles.modalAvatar}>
                      <Text style={styles.modalAvatarText}>{selected.name[0].toUpperCase()}</Text>
                    </View>
                    <View style={{flex: 1}}>
                      <Text style={styles.modalTitle}>{selected.name}</Text>
                      <Text style={styles.modalSub}>{selected.email}</Text>
                    </View>
                    <View style={[styles.statusBadge, {backgroundColor: activeIds.has(selected.id) ? 'rgba(74,222,128,0.1)' : 'rgba(148,163,184,0.1)'}]}>
                      <Text style={[styles.statusBadgeText, {color: activeIds.has(selected.id) ? '#4ade80' : colors.muted}]}>
                        {activeIds.has(selected.id) ? 'ONLINE' : 'OFFLINE'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.detailSection}>
                    <View style={styles.detailItem}>
                      <View style={styles.detailIconWrap}>
                        <Feather name="map-pin" size={16} color={colors.primary} />
                      </View>
                      <View style={{flex: 1}}>
                        <Text style={styles.detailLabel}>Last Known Address</Text>
                        <Text style={styles.detailValue}>{formatAddress(selected)}</Text>
                      </View>
                    </View>

                    {selected.lastLocation?.lat && (
                      <View style={styles.detailItem}>
                        <View style={styles.detailIconWrap}>
                          <Feather name="compass" size={16} color={colors.primary} />
                        </View>
                        <View style={{flex: 1}}>
                          <Text style={styles.detailLabel}>Coordinates</Text>
                          <Text style={styles.detailValue}>
                            {selected.lastLocation.lat.toFixed(6)}, {selected.lastLocation.lng.toFixed(6)}
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>

                  <Pressable style={styles.closeBtn} onPress={() => setSelectedId(null)}>
                    <Text style={styles.closeBtnText}>Dismiss</Text>
                  </Pressable>
                </View>
              </View>
            );
          })()}
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerArea: {marginTop: 10, marginBottom: 20},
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
    borderRadius: 18,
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
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 14,
  },
  userName: {color: colors.text, fontSize: 15, fontWeight: '800'},
  userEmail: {color: colors.muted, fontSize: 12, marginTop: 2},
  actionRow: {flexDirection: 'row', gap: 10},
  actionBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(31,42,68,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  locationFooter: {
    backgroundColor: 'rgba(15,23,42,0.3)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(31,42,68,0.5)',
  },
  locationText: {color: colors.muted, fontSize: 11, flex: 1},

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.85)',
    justifyContent: 'flex-end',
  },
  modalSpacer: {flex: 1},
  modalContent: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 40,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  modalHeader: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 2,
  },
  modalBody: {paddingHorizontal: 24},
  modalTitleRow: {flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 30},
  modalAvatar: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: 'rgba(96,165,250,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(96,165,250,0.2)',
  },
  modalAvatarText: {color: colors.primary, fontSize: 24, fontWeight: '900'},
  modalTitle: {color: colors.text, fontSize: 20, fontWeight: '900'},
  modalSub: {color: colors.muted, fontSize: 14, marginTop: 2},
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusBadgeText: {fontSize: 10, fontWeight: '900'},
  
  detailSection: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 20,
    marginBottom: 30,
  },
  detailItem: {flexDirection: 'row', gap: 16, alignItems: 'center'},
  detailIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(15,23,42,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailLabel: {color: colors.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5},
  detailValue: {color: colors.text, fontSize: 14, fontWeight: '600', marginTop: 4, lineHeight: 20},
  
  closeBtn: {
    backgroundColor: 'rgba(31,42,68,0.5)',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  closeBtnText: {color: colors.text, fontWeight: '800', fontSize: 15},
});

