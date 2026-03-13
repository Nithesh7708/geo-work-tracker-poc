import React, {useEffect, useMemo, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';
import MapView, {Marker} from 'react-native-maps';
import {useNavigation, useRoute} from '@react-navigation/native';

import {userDoc} from '../../firebase/firestoreRefs';
import {Screen} from '../../ui/components';
import {colors} from '../../ui/navTheme';

type RouteParams = {uid: string; name: string};

type LocationPoint = {
  lat: number;
  lng: number;
  accuracy?: number;
  altitude?: number;
  heading?: number;
  updatedAtMs?: number;
  addressLine?: string;
};

export function UserLocationScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const {uid, name} = (route.params || {}) as RouteParams;
  const [location, setLocation] = useState<LocationPoint | null>(null);

  useEffect(() => {
    if (!uid) return;
    const unsub = userDoc(uid).onSnapshot(snap => {
      const data = snap.data() as any;
      setLocation(data?.lastLocation ?? null);
    });
    return unsub;
  }, [uid]);

  const region = useMemo(() => {
    if (!location) return null;
    return {
      latitude: location.lat,
      longitude: location.lng,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
  }, [location]);

  return (
    <Screen>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={styles.backBtn}>
          <Feather name="chevron-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>{name || 'User location'}</Text>
      </View>

      <View style={styles.card}>
        {region ? (
          <MapView style={styles.map} region={region}>
            <Marker
              coordinate={{latitude: region.latitude, longitude: region.longitude}}
              title={name}
              description={location?.addressLine || ''}
            />
          </MapView>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No live location yet.</Text>
          </View>
        )}
      </View>

      {location && (
        <View style={styles.meta}>
          <Text style={styles.metaLabel}>Address</Text>
          <Text style={styles.metaText}>
            {location.addressLine || `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`}
          </Text>
          <Text style={styles.metaSub}>
            Lat: {location.lat.toFixed(6)} · Lng: {location.lng.toFixed(6)}
          </Text>
          {!!location.accuracy && (
            <Text style={styles.metaSub}>Accuracy: {location.accuracy.toFixed(2)} m</Text>
          )}
          {Number.isFinite(location.altitude) && (
            <Text style={styles.metaSub}>
              Altitude: {Number(location.altitude).toFixed(1)} m
            </Text>
          )}
          {Number.isFinite(location.heading) && (
            <Text style={styles.metaSub}>Heading: {Number(location.heading).toFixed(0)}°</Text>
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {flexDirection: 'row', alignItems: 'center', marginTop: 6},
  backBtn: {paddingRight: 6},
  title: {fontSize: 20, fontWeight: '900', color: colors.text},
  card: {
    marginTop: 12,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  map: {height: 280, width: '100%'},
  empty: {height: 280, alignItems: 'center', justifyContent: 'center'},
  emptyText: {color: colors.muted},
  meta: {
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metaLabel: {color: colors.muted, fontSize: 12},
  metaText: {color: colors.text},
  metaSub: {color: colors.muted, marginTop: 6},
});
