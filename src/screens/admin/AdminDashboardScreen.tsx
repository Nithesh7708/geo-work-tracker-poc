import React, {useEffect, useMemo, useState} from 'react';
import {FlatList, StyleSheet, Text, View} from 'react-native';
import MapView, {Marker} from 'react-native-maps';
import Feather from 'react-native-vector-icons/Feather';

import {activeTimersCol, timerSessionsCol, usersCol} from '../../firebase/firestoreRefs';
import {Screen} from '../../ui/components';
import {colors} from '../../ui/navTheme';
import {formatHms} from '../../services/timeFormat';

type LocationPoint = {
  lat: number;
  lng: number;
  accuracy?: number;
  updatedAtMs?: number;
  addressLine?: string;
};

type ActiveRow = {id: string; userName: string; startMs: number; location?: LocationPoint};
type UserLocationRow = {id: string; name: string; location?: LocationPoint};

export function AdminDashboardScreen() {
  const [active, setActive] = useState<ActiveRow[]>([]);
  const [totalUsers, setTotalUsers] = useState<number>(0);
  const [totalSeconds, setTotalSeconds] = useState<number>(0);
  const [userLocations, setUserLocations] = useState<UserLocationRow[]>([]);

  useEffect(() => {
    const unsub = activeTimersCol().onSnapshot(snap => {
      const rows: ActiveRow[] = [];
      snap.forEach(d => {
        const data = d.data() as any;
        rows.push({
          id: d.id,
          userName: data.userName,
          startMs: data.startMs,
          location: data.location,
        });
      });
      setActive(rows);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const unsub = usersCol().onSnapshot(snap => {
      setTotalUsers(snap.size);
      const rows: UserLocationRow[] = [];
      snap.forEach(d => {
        const data = d.data() as any;
        rows.push({
          id: d.id,
          name: data.name || data.email || 'User',
          location: data.lastLocation,
        });
      });
      setUserLocations(rows);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const unsub = timerSessionsCol()
      .orderBy('endMs', 'desc')
      .limit(200)
      .onSnapshot(snap => {
        let sum = 0;
        snap.forEach(d => {
          sum += Number((d.data() as any).durationSec ?? 0);
        });
        setTotalSeconds(sum);
      });
    return unsub;
  }, []);

  const summary = useMemo(() => {
    return [
      {k: 'Users', v: String(totalUsers)},
      {k: 'Active timers', v: String(active.length)},
      {k: 'Tracked (last 200)', v: formatHms(totalSeconds)},
    ];
  }, [totalUsers, active.length, totalSeconds]);

  const activeWithLocation = useMemo(
    () =>
      active.filter(
        a =>
          !!a.location &&
          Number.isFinite(a.location?.lat) &&
          Number.isFinite(a.location?.lng),
      ),
    [active],
  );

  const usersWithLocation = useMemo(
    () =>
      userLocations.filter(
        u =>
          !!u.location &&
          Number.isFinite(u.location?.lat) &&
          Number.isFinite(u.location?.lng),
      ),
    [userLocations],
  );

  const activeIdSet = useMemo(() => new Set(active.map(a => a.id)), [active]);

  const mapRegion = useMemo(() => {
    if (usersWithLocation.length === 0) return null;
    const lats = usersWithLocation.map(a => a.location!.lat);
    const lngs = usersWithLocation.map(a => a.location!.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latitudeDelta = Math.max(0.01, (maxLat - minLat) * 1.6);
    const longitudeDelta = Math.max(0.01, (maxLng - minLng) * 1.6);
    return {
      latitude: (minLat + maxLat) / 2,
      longitude: (minLng + maxLng) / 2,
      latitudeDelta,
      longitudeDelta,
    };
  }, [activeWithLocation]);

  function formatAge(ms?: number) {
    if (!ms) return 'Unknown';
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    return `${diffHr}h ago`;
  }

  function formatAddressOrLatLng(location?: LocationPoint) {
    if (location?.addressLine) return location.addressLine;
    if (!location || !Number.isFinite(location.lat) || !Number.isFinite(location.lng))
      return 'No location';
    const lat = location.lat.toFixed(5);
    const lng = location.lng.toFixed(5);
    return `${lat}, ${lng}`;
  }

  return (
    <Screen>
      <Text style={styles.section}>Overview</Text>
      <View style={styles.summary}>
        {summary.map((s, idx) => (
          <View key={s.k} style={[styles.summaryItem, idx > 0 && {marginLeft: 10}]}>
            <Text style={styles.k}>{s.k}</Text>
            <Text style={styles.v}>{s.v}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.section}>Live map</Text>
      <View style={styles.mapCard}>
        {mapRegion ? (
          <MapView style={styles.map} region={mapRegion}>
            {usersWithLocation.map(item => (
              <Marker
                key={item.id}
                coordinate={{latitude: item.location!.lat, longitude: item.location!.lng}}
                title={item.name}
                pinColor={activeIdSet.has(item.id) ? '#22c55e' : '#60a5fa'}
                description={`Updated ${formatAge(item.location?.updatedAtMs)}${
                  activeIdSet.has(item.id) ? ' • Active' : ''
                }`}
              />
            ))}
          </MapView>
        ) : (
          <View style={styles.mapEmpty}>
            <Text style={styles.mapEmptyText}>No live locations yet.</Text>
          </View>
        )}
      </View>

      <Text style={styles.section}>Active timers</Text>
      <FlatList
        data={active}
        keyExtractor={i => i.id}
        contentContainerStyle={{paddingTop: 8}}
        ItemSeparatorComponent={() => <View style={{height: 10}} />}
        renderItem={({item}) => {
          const elapsedSec = Math.max(0, Math.floor((Date.now() - item.startMs) / 1000));
          return (
            <View style={styles.row}>
              <View style={styles.rowHeader}>
                <Text style={styles.h}>{item.userName}</Text>
                <Text style={styles.badge}>Running</Text>
              </View>
              <Text style={styles.p}>Duration: {formatHms(elapsedSec)}</Text>
              <View style={styles.inline}>
                <Feather name="map-pin" size={14} color={colors.muted} />
                <View style={{flex: 1}}>
                  <Text style={styles.pLabel}>Address</Text>
                  <Text style={styles.pInline}>{formatAddressOrLatLng(item.location)}</Text>
                </View>
              </View>
              {!!item.location && (
                <Text style={styles.p}>
                  Lat: {item.location.lat.toFixed(6)} · Lng: {item.location.lng.toFixed(6)}
                </Text>
              )}
              {!!item.location?.accuracy && (
                <Text style={styles.p}>Accuracy: {item.location.accuracy.toFixed(2)} m</Text>
              )}
              {Number.isFinite(item.location?.altitude) && (
                <Text style={styles.p}>Altitude: {Number(item.location?.altitude).toFixed(1)} m</Text>
              )}
              {Number.isFinite(item.location?.heading) && (
                <Text style={styles.p}>Heading: {Number(item.location?.heading).toFixed(0)}°</Text>
              )}
              <Text style={styles.p}>Updated: {formatAge(item.location?.updatedAtMs)}</Text>
            </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {marginTop: 10, color: colors.muted, fontWeight: '800'},
  summary: {flexDirection: 'row', marginTop: 10},
  summaryItem: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  k: {color: colors.muted, fontSize: 12},
  v: {color: colors.text, fontWeight: '900', fontSize: 18, marginTop: 4},
  mapCard: {
    marginTop: 10,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  map: {height: 220, width: '100%'},
  mapEmpty: {
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  mapEmptyText: {color: colors.muted},
  row: {
    borderRadius: 14,
    padding: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  h: {color: colors.text, fontWeight: '900', fontSize: 16},
  badge: {
    color: '#22c55e',
    fontSize: 12,
    fontWeight: '700',
    backgroundColor: 'rgba(34,197,94,0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  p: {color: colors.muted, marginTop: 6},
  pLabel: {color: colors.muted, fontSize: 11},
  inline: {flexDirection: 'row', alignItems: 'center', marginTop: 6},
  pInline: {color: colors.text, marginLeft: 6, marginTop: 2, lineHeight: 18},
});
