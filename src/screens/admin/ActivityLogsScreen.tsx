import React, {useEffect, useState} from 'react';
import {FlatList, StyleSheet, Text, View} from 'react-native';

import {activityLogsCol} from '../../firebase/firestoreRefs';
import {Screen} from '../../ui/components';
import {colors} from '../../ui/navTheme';

type LogRow = {
  id: string;
  type: string;
  userName: string;
  createdAtText: string;
  metaText: string;
};

export function ActivityLogsScreen() {
  const [rows, setRows] = useState<LogRow[]>([]);

  useEffect(() => {
    const unsub = activityLogsCol()
      .orderBy('createdAt', 'desc')
      .limit(100)
      .onSnapshot(snap => {
        const next: LogRow[] = [];
        snap.forEach(d => {
          const data = d.data() as any;
          const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : null;
          next.push({
            id: d.id,
            type: data.type,
            userName: data.userName,
            createdAtText: createdAt ? createdAt.toLocaleString() : '',
            metaText: JSON.stringify(data.meta ?? {}),
          });
        });
        setRows(next);
      });
    return unsub;
  }, []);

  return (
    <Screen>
      <FlatList
        data={rows}
        keyExtractor={r => r.id}
        contentContainerStyle={{paddingTop: 12}}
        ItemSeparatorComponent={() => <View style={{height: 10}} />}
        renderItem={({item}) => (
          <View style={styles.row}>
            <Text style={styles.h}>
              {item.type} · {item.userName}
            </Text>
            <Text style={styles.p}>{item.createdAtText}</Text>
            <Text style={styles.meta}>{item.metaText}</Text>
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
  h: {color: colors.text, fontWeight: '900', fontSize: 16},
  p: {color: colors.muted, marginTop: 6},
  meta: {color: '#64748b', marginTop: 8, fontSize: 12},
});
