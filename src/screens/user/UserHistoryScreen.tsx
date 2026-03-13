import React, {useEffect, useState} from 'react';
import {FlatList, StyleSheet, Text, View} from 'react-native';

import {useAuth} from '../../state/AuthProvider';
import {timerSessionsCol} from '../../firebase/firestoreRefs';
import {Screen} from '../../ui/components';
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

  return (
    <Screen>
      <FlatList
        data={rows}
        keyExtractor={r => r.id}
        contentContainerStyle={{paddingTop: 12}}
        ItemSeparatorComponent={() => <View style={{height: 10}} />}
        renderItem={({item}) => (
          <View style={styles.row}>
            <Text style={styles.h}>{formatHms(item.durationSec)}</Text>
            <Text style={styles.p}>
              {new Date(item.startMs).toLocaleString()} → {new Date(item.endMs).toLocaleString()}
            </Text>
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    borderRadius: 14,
    padding: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  h: {color: colors.text, fontWeight: '900', fontSize: 18},
  p: {color: colors.muted, marginTop: 6},
});
