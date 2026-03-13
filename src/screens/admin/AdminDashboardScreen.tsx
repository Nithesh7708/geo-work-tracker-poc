import React, {useEffect, useMemo, useState} from 'react';
import {FlatList, Pressable, StyleSheet, Text, View} from 'react-native';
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
  const [sessionCount, setSessionCount] = useState<number>(0);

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
        contentContainerStyle={{paddingBottom: 24}}
        ItemSeparatorComponent={() => <View style={{height: 10}} />}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <View style={styles.headerTop}>
                <View style={styles.headerTitleBlock}>
                  <Text style={styles.title}>Admin Dashboard</Text>
                  <Text style={styles.subtitle}>
                    Live workforce activity and performance insights.
                  </Text>
                </View>
              </View>
              <View style={styles.filterRow} />
            </View>

            <View style={styles.summaryList}>
              <StatCard
                title="Total users"
                value={String(totalUsers)}
                icon="users"
                tone="blue"
                trend={totalUsers > 0 ? '+6%' : '—'}
                caption="All onboarded users"
              />
              <StatCard
                title="Active now"
                value={String(activeCount)}
                icon="activity"
                tone="green"
                trend={activePct >= 50 ? '+12%' : '-4%'}
                caption="Currently tracking time"
              />
              <StatCard
                title="Tracked (last 200)"
                value={formatHms(totalSeconds)}
                icon="clock"
                tone="purple"
                trend={sessionCount > 0 ? `Avg ${formatHms(avgSessionSec)}` : '—'}
                caption="Sum of recent sessions"
              />
              <StatCard
                title="Live locations"
                value={`${usersWithLocation.length}`}
                icon="map-pin"
                tone="orange"
                trend={locationPct >= 60 ? '+3%' : '-5%'}
                caption="Reporting location"
              />
            </View>

            <Text style={styles.section}>Active timers</Text>
            <Text style={styles.sectionSub}>Live tracking sessions</Text>
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No active timers</Text>
            <Text style={styles.emptySub}>Users will appear here when they start tracking.</Text>
          </View>
        }
        renderItem={({item}) => {
          const elapsedSec = Math.max(0, Math.floor((Date.now() - item.startMs) / 1000));
          return (
            <View style={styles.row}>
              <View style={styles.rowTop}>
                <View style={{flex: 1}}>
                  <Text style={styles.h}>{item.userName}</Text>
                  <Text style={styles.rowSub}>Updated {formatAge(item.location?.updatedAtMs)}</Text>
                </View>
                <Text style={styles.badge}>Running</Text>
              </View>
              <View style={styles.rowMeta}>
                <View style={styles.metaCard}>
                  <Text style={styles.metaLabel}>Duration</Text>
                  <Text style={styles.metaValue}>{formatHms(elapsedSec)}</Text>
                </View>
                <View style={styles.metaCard}>
                  <Text style={styles.metaLabel}>Location</Text>
                  <Text style={styles.metaValue} numberOfLines={2}>
                    {formatAddressOrLatLng(item.location)}
                  </Text>
                </View>
                <View style={styles.metaCard}>
                  <Text style={styles.metaLabel}>Accuracy</Text>
                  <Text style={styles.metaValue}>
                    {item.location?.accuracy ? `${item.location.accuracy.toFixed(1)} m` : '—'}
                  </Text>
                </View>
              </View>
              {!!item.location && (
                <View style={styles.metaFoot}>
                  <Text style={styles.metaInline}>
                    Lat: {item.location.lat.toFixed(6)} · Lng: {item.location.lng.toFixed(6)}
                  </Text>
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
  caption,
}: {
  title: string;
  value: string;
  icon: string;
  tone: 'blue' | 'green' | 'purple' | 'orange';
  trend: string;
  caption: string;
}) {
  const toneMap = {
    blue: '#38bdf8',
    green: '#22c55e',
    purple: '#a78bfa',
    orange: '#f59e0b',
  } as const;
  return (
    <View style={styles.statCard}>
      <View style={styles.statHeaderRow}>
        <View style={[styles.statIcon, {backgroundColor: `${toneMap[tone]}1f`}]}>
          <Feather name={icon as any} size={16} color={toneMap[tone]} />
        </View>
        <Text style={styles.statTitle}>{title}</Text>
      </View>
      <View style={styles.statValueRow}>
        <Text style={styles.statValue}>{value}</Text>
        <View style={styles.statTrendPill}>
          <Text style={styles.statTrendText}>{trend}</Text>
        </View>
      </View>
      <Text style={styles.statCaption}>{caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {marginTop: 6},
  headerTop: {flexDirection: 'row', alignItems: 'center'},
  headerTitleBlock: {flex: 1},
  title: {fontSize: 22, fontWeight: '900', color: colors.text},
  subtitle: {color: colors.muted, marginTop: 4, lineHeight: 18},
  filterRow: {height: 0},
  section: {marginTop: 10, color: colors.muted, fontWeight: '800'},
  sectionSub: {color: colors.muted, marginTop: 4, marginBottom: 6},
  summaryList: {marginTop: 14},
  statCard: {
    borderRadius: 16,
    padding: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  statHeaderRow: {flexDirection: 'row', alignItems: 'center'},
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  statTitle: {color: colors.muted, fontSize: 12, fontWeight: '700'},
  statValueRow: {marginTop: 10, flexDirection: 'row', alignItems: 'center'},
  statValue: {color: colors.text, fontWeight: '900', fontSize: 22, marginRight: 10},
  statTrendPill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: 'rgba(34,197,94,0.14)',
  },
  statTrendText: {color: '#22c55e', fontWeight: '800', fontSize: 11},
  statCaption: {color: colors.muted, fontSize: 11, marginTop: 6},
  row: {
    borderRadius: 14,
    padding: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowTop: {flexDirection: 'row', alignItems: 'center'},
  rowSub: {color: colors.muted, marginTop: 4},
  rowMeta: {marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 10},
  metaCard: {
    borderRadius: 12,
    padding: 12,
    backgroundColor: 'rgba(15,23,42,0.35)',
    borderWidth: 1,
    borderColor: colors.border,
    flexBasis: '48%',
    flexGrow: 1,
  },
  metaLabel: {color: colors.muted, fontSize: 11, letterSpacing: 0.4},
  metaValue: {color: colors.text, fontWeight: '700', marginTop: 6, lineHeight: 18},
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
  metaFoot: {
    marginTop: 10,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(148,163,184,0.12)',
    alignSelf: 'flex-start',
  },
  metaInline: {color: colors.muted, fontSize: 12},
  emptyCard: {
    marginTop: 12,
    borderRadius: 14,
    padding: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTitle: {color: colors.text, fontWeight: '800'},
  emptySub: {color: colors.muted, marginTop: 6},
});
