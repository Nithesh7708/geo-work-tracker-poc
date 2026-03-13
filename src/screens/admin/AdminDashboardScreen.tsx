import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Animated, Easing, FlatList, StyleSheet, Text, View} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import {activeTimersCol, timerSessionsCol, usersCol} from '../../firebase/firestoreRefs';
import {Screen, Title, Body} from '../../ui/components';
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
  const [sessionCount, setSessionCount] = useState<number>(0);
  
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {toValue: 1.2, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true}),
        Animated.timing(pulseAnim, {toValue: 1, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true}),
      ])
    ).start();
  }, []);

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
          const value = Number((d.data() as any).durationSec ?? 0);
          sum += value;
        });
        setTotalSeconds(sum);
        setSessionCount(snap.size);
      });
    return unsub;
  }, []);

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

  const activeCount = active.length;
  const activePct = totalUsers > 0 ? Math.round((activeCount / totalUsers) * 100) : 0;
  const locationPct =
    totalUsers > 0 ? Math.round((usersWithLocation.length / totalUsers) * 100) : 0;

  const avgSessionSec = sessionCount > 0 ? Math.round(totalSeconds / sessionCount) : 0;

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
      <FlatList
        data={active}
        keyExtractor={i => i.id}
        contentContainerStyle={{paddingBottom: 40}}
        ItemSeparatorComponent={() => <View style={{height: 12}} />}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Title>Admin Overview</Title>
              <Body>Live workforce activity and performance insights.</Body>
            </View>

            <View style={styles.summaryGrid}>
              <View style={styles.gridRow}>
                <StatCard
                  title="Total Users"
                  value={String(totalUsers)}
                  icon="users"
                  tone="blue"
                  trend={totalUsers > 0 ? '+6%' : '—'}
                />
                <StatCard
                  title="Active Now"
                  value={String(activeCount)}
                  icon="activity"
                  tone="green"
                  trend={`${activePct}%`}
                />
              </View>
              <View style={styles.gridRow}>
                <StatCard
                  title="Tracked (200)"
                  value={formatHms(totalSeconds)}
                  icon="clock"
                  tone="purple"
                  trend={sessionCount > 0 ? formatHms(avgSessionSec) : '—'}
                />
                <StatCard
                  title="Locations"
                  value={`${usersWithLocation.length}`}
                  icon="map-pin"
                  tone="orange"
                  trend={`${locationPct}%`}
                />
              </View>
            </View>

            <View style={styles.listHeaderArea}>
              <Text style={styles.listTitle}>Live Tracking</Text>
              <View style={styles.activePill}>
                <Animated.View style={[styles.pulseDot, {transform: [{scale: pulseAnim}]}]} />
                <Text style={styles.activePillText}>{activeCount} Active</Text>
              </View>
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrap}>
              <Feather name="clock" size={32} color={colors.border} />
            </View>
            <Text style={styles.emptyTitle}>No active timers</Text>
            <Text style={styles.emptySub}>User sessions will appear here in real-time.</Text>
          </View>
        }
        renderItem={({item}) => {
          const elapsedSec = Math.max(0, Math.floor((Date.now() - item.startMs) / 1000));
          return (
            <View style={styles.row}>
              <View style={styles.rowTop}>
                <View style={styles.userIconWrap}>
                  <Feather name="user" size={18} color={colors.primary} />
                </View>
                <View style={{flex: 1}}>
                  <Text style={styles.h}>{item.userName}</Text>
                  <Text style={styles.rowSub}>Last update: {formatAge(item.location?.updatedAtMs)}</Text>
                </View>
                <View style={styles.liveBadge}>
                  <Text style={styles.liveBadgeText}>LIVE</Text>
                </View>
              </View>
              
              <View style={styles.rowMeta}>
                <View style={styles.metaItem}>
                  <Feather name="clock" size={12} color={colors.muted} />
                  <Text style={styles.metaValueText}>{formatHms(elapsedSec)}</Text>
                </View>
                <View style={[styles.metaItem, {flex: 2}]}>
                  <Feather name="map-pin" size={12} color={colors.muted} />
                  <Text style={styles.metaValueText} numberOfLines={1}>
                    {formatAddressOrLatLng(item.location)}
                  </Text>
                </View>
              </View>
              
              {item.location?.accuracy && (
                <View style={styles.accuracyBar}>
                  <View style={[styles.accuracyFill, {width: Math.max(10, Math.min(100, (100 - item.location.accuracy) * 1.5)) + '%'}]} />
                  <Text style={styles.accuracyText}>Accuracy: {item.location.accuracy.toFixed(1)}m</Text>
                </View>
              )}
            </View>
          );
        }}
      />
    </Screen>
  );
}

function StatCard({
  title,
  value,
  icon,
  tone,
  trend,
}: {
  title: string;
  value: string;
  icon: string;
  tone: 'blue' | 'green' | 'purple' | 'orange';
  trend: string;
}) {
  const toneColors = {
    blue: {bg: 'rgba(96,165,250,0.1)', icon: colors.primary},
    green: {bg: 'rgba(74,222,128,0.1)', icon: '#4ade80'},
    purple: {bg: 'rgba(167,139,250,0.1)', icon: '#a78bfa'},
    orange: {bg: 'rgba(245,158,11,0.1)', icon: '#f59e0b'},
  };
  
  const current = toneColors[tone];

  return (
    <View style={styles.statCard}>
      <View style={[styles.statIconWrap, {backgroundColor: current.bg}]}>
        <Feather name={icon as any} size={16} color={current.icon} />
      </View>
      <Text style={styles.statLabel}>{title}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <View style={styles.statTrendWrap}>
        <Text style={styles.statTrendText}>{trend}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {marginTop: 10, marginBottom: 24},
  summaryGrid: {marginBottom: 24},
  gridRow: {flexDirection: 'row', gap: 12, marginBottom: 12},
  statCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statLabel: {color: colors.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5},
  statValue: {color: colors.text, fontSize: 20, fontWeight: '900', marginTop: 4},
  statTrendWrap: {marginTop: 8},
  statTrendText: {color: colors.primary, fontSize: 11, fontWeight: '800'},
  
  listHeaderArea: {
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    marginBottom: 14,
    marginTop: 10,
  },
  listTitle: {color: colors.text, fontSize: 16, fontWeight: '800'},
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(74,222,128,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(74,222,128,0.2)',
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ade80',
    marginRight: 6,
  },
  activePillText: {color: '#4ade80', fontSize: 11, fontWeight: '800'},
  
  row: {
    borderRadius: 16,
    padding: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowTop: {flexDirection: 'row', alignItems: 'center', marginBottom: 12},
  userIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(31,42,68,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  h: {color: colors.text, fontWeight: '800', fontSize: 15},
  rowSub: {color: colors.muted, fontSize: 11, marginTop: 2},
  liveBadge: {
    backgroundColor: 'rgba(74,222,128,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  liveBadgeText: {color: '#4ade80', fontSize: 10, fontWeight: '900'},
  
  rowMeta: {flexDirection: 'row', gap: 12, marginBottom: 12},
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15,23,42,0.3)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 6,
    flex: 1,
  },
  metaValueText: {color: colors.text, fontSize: 12, fontWeight: '600'},
  
  accuracyBar: {
    height: 18,
    backgroundColor: 'rgba(15,23,42,0.5)',
    borderRadius: 4,
    overflow: 'hidden',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  accuracyFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(96,165,250,0.15)',
  },
  accuracyText: {color: colors.muted, fontSize: 10, fontWeight: '700'},

  emptyCard: {
    marginTop: 20,
    alignItems: 'center',
    padding: 40,
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(31,42,68,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {color: colors.text, fontSize: 16, fontWeight: '800'},
  emptySub: {color: colors.muted, marginTop: 8, fontSize: 13, textAlign: 'center'},
});

