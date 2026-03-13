import React, {useEffect, useState} from 'react';
import {FlatList, StyleSheet, Text, View} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import {activityLogsCol} from '../../firebase/firestoreRefs';
import {Screen, Title, Body} from '../../ui/components';
import {colors} from '../../ui/navTheme';

type LogRow = {
  id: string;
  type: string;
  userName: string;
  createdAtText: string;
  meta: any;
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
            createdAtText: createdAt ? createdAt.toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }) : '',
            meta: data.meta ?? {},
          });
        });
        setRows(next);
      });
    return unsub;
  }, []);

  const getLogConfig = (type: string) => {
    switch (type) {
      case 'TIMER_STARTED':
        return {icon: 'play-circle', color: '#4ade80', label: 'Started'};
      case 'TIMER_STOPPED':
        return {icon: 'stop-circle', color: colors.primary, label: 'Stopped'};
      case 'TIMER_KILLED':
        return {icon: 'x-circle', color: '#fca5a5', label: 'Cancelled'};
      default:
        return {icon: 'info', color: colors.muted, label: type};
    }
  };

  return (
    <Screen>
      <FlatList
        data={rows}
        keyExtractor={r => r.id}
        ListHeaderComponent={
          <View style={styles.header}>
            <Title>Activity Logs</Title>
            <Body>System events and user tracking audit trail.</Body>
          </View>
        }
        contentContainerStyle={{paddingBottom: 40}}
        ItemSeparatorComponent={() => <View style={{height: 12}} />}
        renderItem={({item}) => {
          const config = getLogConfig(item.type);
          return (
            <View style={styles.row}>
              <View style={styles.rowTop}>
                <View style={[styles.iconWrap, {backgroundColor: `${config.color}15`}]}>
                  <Feather name={config.icon as any} size={18} color={config.color} />
                </View>
                <View style={{flex: 1}}>
                  <View style={styles.titleRow}>
                    <Text style={styles.userName}>{item.userName}</Text>
                    <Text style={styles.timeText}>{item.createdAtText}</Text>
                  </View>
                  <View style={styles.typeBadge}>
                    <Text style={[styles.typeText, {color: config.color}]}>{config.label}</Text>
                  </View>
                </View>
              </View>
              {Object.keys(item.meta).length > 0 && (
                <View style={styles.metaBox}>
                  <Text style={styles.metaTitle}>Event Data</Text>
                  <Text style={styles.metaContent}>{JSON.stringify(item.meta, null, 2)}</Text>
                </View>
              )}
            </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {marginTop: 10, marginBottom: 24},
  row: {
    borderRadius: 18,
    padding: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowTop: {flexDirection: 'row', alignItems: 'center'},
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  titleRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  userName: {color: colors.text, fontWeight: '800', fontSize: 15},
  timeText: {color: colors.muted, fontSize: 11},
  typeBadge: {marginTop: 4},
  typeText: {fontSize: 11, fontWeight: '900', letterSpacing: 0.5, textTransform: 'uppercase'},
  metaBox: {
    marginTop: 14,
    padding: 12,
    backgroundColor: 'rgba(15,23,42,0.3)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metaTitle: {color: colors.muted, fontSize: 10, fontWeight: '700', marginBottom: 6, textTransform: 'uppercase'},
  metaContent: {color: '#94a3b8', fontSize: 11, fontFamily: 'monospace'},
});

