import React, {useEffect, useMemo, useState} from 'react';
import {FlatList, StyleSheet, Text, View} from 'react-native';

import {activeTimersCol, timerSessionsCol, usersCol} from '../../firebase/firestoreRefs';
import {Screen} from '../../ui/components';
import {colors} from '../../ui/navTheme';
import {formatHms} from '../../services/timeFormat';

type ActiveRow = {id: string; userName: string; startMs: number};

export function AdminDashboardScreen() {
  const [active, setActive] = useState<ActiveRow[]>([]);
  const [totalUsers, setTotalUsers] = useState<number>(0);
  const [totalSeconds, setTotalSeconds] = useState<number>(0);

  useEffect(() => {
    const unsub = activeTimersCol().onSnapshot(snap => {
      const rows: ActiveRow[] = [];
      snap.forEach(d => {
        const data = d.data() as any;
        rows.push({id: d.id, userName: data.userName, startMs: data.startMs});
      });
      setActive(rows);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const unsub = usersCol().onSnapshot(snap => setTotalUsers(snap.size));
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
              <Text style={styles.h}>{item.userName}</Text>
              <Text style={styles.p}>Running: {formatHms(elapsedSec)}</Text>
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
