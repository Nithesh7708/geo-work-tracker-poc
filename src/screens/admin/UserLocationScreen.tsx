import React, {useEffect, useMemo, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';
import MapView, {Marker} from 'react-native-maps';
import {useNavigation, useRoute} from '@react-navigation/native';

import {userDoc} from '../../firebase/firestoreRefs';
import {Screen, Title} from '../../ui/components';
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
          <Feather name="arrow-left" size={24} color={colors.text} />
        </Pressable>
        <Title>{name || 'Location'}</Title>
      </View>

      <View style={styles.mapContainer}>
        {region ? (
          <MapView 
            style={styles.map} 
            region={region}
            customMapStyle={mapStyle}
          >
            <Marker
              coordinate={{latitude: region.latitude, longitude: region.longitude}}
              title={name}
            >
              <View style={styles.markerWrap}>
                <View style={styles.markerInner}>
                  <Feather name="user" size={14} color="#fff" />
                </View>
                <View style={styles.markerArrow} />
              </View>
            </Marker>
          </MapView>
        ) : (
          <View style={styles.empty}>
            <Feather name="map-pin" size={40} color={colors.border} />
            <Text style={styles.emptyText}>No live location yet.</Text>
          </View>
        )}
      </View>

      {location && (
        <View style={styles.metaContainer}>
          <View style={styles.addressCard}>
            <View style={styles.iconBox}>
              <Feather name="map-pin" size={18} color={colors.primary} />
            </View>
            <View style={{flex: 1}}>
              <Text style={styles.metaLabel}>LAST KNOWN ADDRESS</Text>
              <Text style={styles.addressText}>
                {location.addressLine || 'Address not resolved'}
              </Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>LATITUDE</Text>
              <Text style={styles.statValue}>{location.lat.toFixed(6)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>LONGITUDE</Text>
              <Text style={styles.statValue}>{location.lng.toFixed(6)}</Text>
            </View>
          </View>

          <View style={styles.detailsGrid}>
            {!!location.accuracy && (
              <View style={styles.detailItem}>
                <Feather name="target" size={14} color={colors.muted} />
                <Text style={styles.detailText}>Accuracy: {location.accuracy.toFixed(1)}m</Text>
              </View>
            )}
            {Number.isFinite(location.altitude) && (
              <View style={styles.detailItem}>
                <Feather name="trending-up" size={14} color={colors.muted} />
                <Text style={styles.detailText}>Altitude: {Number(location.altitude).toFixed(1)}m</Text>
              </View>
            )}
          </View>
        </View>
      )}
    </Screen>
  );
}

const mapStyle = [
  {
    "elementType": "geometry",
    "stylers": [{"color": "#1d2c4d"}]
  },
  {
    "elementType": "labels.text.fill",
    "stylers": [{"color": "#8ec3b9"}]
  },
  {
    "elementType": "labels.text.stroke",
    "stylers": [{"color": "#1a3646"}]
  },
  {
    "featureType": "administrative.country",
    "elementType": "geometry.stroke",
    "stylers": [{"color": "#4b6878"}]
  },
  {
    "featureType": "landscape.man_made",
    "elementType": "geometry.stroke",
    "stylers": [{"color": "#334e87"}]
  },
  {
    "featureType": "poi",
    "elementType": "geometry",
    "stylers": [{"color": "#283d6a"}]
  },
  {
    "featureType": "road",
    "elementType": "geometry",
    "stylers": [{"color": "#304a7d"}]
  },
  {
    "featureType": "water",
    "elementType": "geometry",
    "stylers": [{"color": "#0e1626"}]
  }
];

const styles = StyleSheet.create({
  header: {flexDirection: 'row', alignItems: 'center', marginTop: 10, marginBottom: 20, gap: 12},
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  mapContainer: {
    height: 320,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  map: {flex: 1},
  markerWrap: {alignItems: 'center'},
  markerInner: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  markerArrow: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: colors.primary,
    marginTop: -2,
  },
  empty: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16},
  emptyText: {color: colors.muted, fontSize: 15, fontWeight: '600'},
  
  metaContainer: {marginTop: 24, gap: 16},
  addressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 16,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(96,165,250,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaLabel: {color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1},
  addressText: {color: colors.text, fontSize: 15, fontWeight: '600', marginTop: 4, lineHeight: 20},
  
  statsRow: {flexDirection: 'row', gap: 12},
  statCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statLabel: {color: colors.muted, fontSize: 9, fontWeight: '800', letterSpacing: 0.5},
  statValue: {color: colors.text, fontSize: 14, fontWeight: '700', marginTop: 4},
  
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: 'rgba(15,23,42,0.3)',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  detailItem: {flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: '45%'},
  detailText: {color: colors.muted, fontSize: 12, fontWeight: '600'},
});

