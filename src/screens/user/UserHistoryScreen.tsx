import React, {useEffect, useState} from 'react';
import {FlatList, StyleSheet, Text, View} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import {useAuth} from '../../state/AuthProvider';
import {timerSessionsCol} from '../../firebase/firestoreRefs';
import {Screen, Title, Body} from '../../ui/components';
import {colors} from '../../ui/navTheme';
import {formatHms} from '../../services/timeFormat';

type SessionRow = {
  id: string;
  startMs: number;
  endMs: number;
  durationSec: number;
};

export function UserHistoryScreen() {
  const {firebaseUser} = useAuth();
  const uid = firebaseUser?.uid ?? '';
  const [rows, setRows] = useState<SessionRow[]>([]);

  useEffect(() => {
    if (!uid) return;
    const unsub = timerSessionsCol()
      .where('uid', '==', uid)
      .limit(50)
      .onSnapshot(
        snap => {
          if (!snap || typeof (snap as any).forEach !== 'function') {
            setRows([]);
            return;
          }
          const next: SessionRow[] = [];
          snap.forEach(d => {
            const data = d.data() as any;
            next.push({
              id: d.id,
              startMs: Number(data.startMs ?? 0),
              endMs: Number(data.endMs ?? 0),
              durationSec: Number(data.durationSec ?? 0),
            });
          });
          next.sort((a, b) => b.endMs - a.endMs);
          setRows(next);
        },
        () => {
          setRows([]);
        },
      );
    return unsub;
  }, [uid]);

  const totalSec = rows.reduce((acc, curr) => acc + curr.durationSec, 0);

  const renderHeader = () => (
    <View style={styles.headerArea}>
      <Title>Activity History</Title>
      <Body>Your recent work sessions and tracked time.</Body>
      
      {rows.length > 0 && (
        <View style={styles.summaryCard}>
          <View style={styles.summaryIcon}>
            <Feather name="bar-chart-2" size={20} color={colors.primary} />
          </View>
          <View>
            <Text style={styles.summaryLabel}>Total Time Tracked</Text>
            <Text style={styles.summaryValue}>{formatHms(totalSec)}</Text>
          </View>
        </View>
      )}
    </View>
  );

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconWrap}>
        <Feather name="calendar" size={48} color={colors.border} />
      </View>
      <Text style={styles.emptyTitle}>No sessions yet</Text>
      <Text style={styles.emptyText}>Start your first timer from the dashboard to see your history here.</Text>
    </View>
  );

  return (
    <Screen>
      <FlatList
        data={rows}
        keyExtractor={r => r.id}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{height: 12}} />}
        renderItem={({item}) => {
          const startDate = new Date(item.startMs);
          const endDate = new Date(item.endMs);
          const dateStr = startDate.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          });
          const timeStr = `${startDate.toLocaleTimeString(undefined, {
            hour: '2-digit',
            minute: '2-digit',
          })} - ${endDate.toLocaleTimeString(undefined, {
            hour: '2-digit',
            minute: '2-digit',
          })}`;

          return (
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <View style={styles.rowIconWrap}>
                  <Feather name="clock" size={16} color={colors.primary} />
                </View>
                <View>
                  <Text style={styles.rowDate}>{dateStr}</Text>
                  <Text style={styles.rowTime}>{timeStr}</Text>
                </View>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.rowDuration}>{formatHms(item.durationSec)}</Text>
              </View>
            </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: {paddingBottom: 40},
  headerArea: {marginTop: 10, marginBottom: 24},
  summaryCard: {
    marginTop: 20,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(96,165,250,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  summaryLabel: {color: colors.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5},
  summaryValue: {color: colors.text, fontSize: 22, fontWeight: '900', marginTop: 2},
  row: {
    borderRadius: 16,
    padding: 16,
    backgroundColor: colors.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowLeft: {flexDirection: 'row', alignItems: 'center', flex: 1},
  rowIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(96,165,250,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  rowDate: {color: colors.text, fontWeight: '700', fontSize: 15},
  rowTime: {color: colors.muted, fontSize: 12, marginTop: 2},
  rowRight: {alignItems: 'flex-end'},
  rowDuration: {color: colors.primary, fontWeight: '900', fontSize: 16},
  emptyContainer: {
    marginTop: 60,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(31,42,68,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyTitle: {color: colors.text, fontSize: 18, fontWeight: '800'},
  emptyText: {color: colors.muted, fontSize: 14, textAlign: 'center', marginTop: 10, lineHeight: 20},
});

