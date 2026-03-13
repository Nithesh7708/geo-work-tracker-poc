import React, {useEffect, useRef} from 'react';
import {ActivityIndicator, Animated, Easing, StyleSheet, Text, View} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

export function SplashScreen() {
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const glow = useRef(new Animated.Value(0.2)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslate = useRef(new Animated.Value(6)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 2400,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {toValue: 1.08, duration: 900, useNativeDriver: true}),
        Animated.timing(pulse, {toValue: 1, duration: 900, useNativeDriver: true}),
      ]),
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {toValue: 0.45, duration: 1400, useNativeDriver: true}),
        Animated.timing(glow, {toValue: 0.2, duration: 1400, useNativeDriver: true}),
      ]),
    ).start();

    Animated.parallel([
      Animated.timing(titleOpacity, {toValue: 1, duration: 800, useNativeDriver: true}),
      Animated.timing(titleTranslate, {toValue: 0, duration: 800, useNativeDriver: true}),
    ]).start();
  }, [spin, pulse, glow, titleOpacity, titleTranslate]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.glowTop, {opacity: glow}]} />
      <Animated.View style={[styles.glowBottom, {opacity: glow}]} />
      <View style={styles.ringOrbit}>
        <Animated.View style={[styles.orbit, {transform: [{rotate}]}]}>
          <View style={styles.orbitDot} />
        </Animated.View>
        <Animated.View style={[styles.iconWrap, {transform: [{scale: pulse}]}]}>
          <Feather name="map-pin" size={26} color="#7dd3fc" />
        </Animated.View>
      </View>
      <Animated.View style={{opacity: titleOpacity, transform: [{translateY: titleTranslate}]}}>
        <Text style={styles.title}>GTrack</Text>
        <Text style={styles.tagline}>Smart Geo Work Tracking</Text>
      </Animated.View>
      <View style={styles.loader}>
        <ActivityIndicator color="#93c5fd" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0b1022',
  },
  glowTop: {
    position: 'absolute',
    top: -120,
    right: -80,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(56,189,248,0.18)',
  },
  glowBottom: {
    position: 'absolute',
    bottom: -140,
    left: -100,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(167,139,250,0.18)',
  },
  ringOrbit: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  orbit: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.2)',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  orbitDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: -4,
    backgroundColor: '#22d3ee',
    shadowColor: '#22d3ee',
    shadowOpacity: 0.7,
    shadowRadius: 8,
    elevation: 6,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15,23,42,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.25)',
    shadowColor: '#60a5fa',
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 6,
    marginBottom: 0,
  },
  title: {
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: '#f8fafc',
    textAlign: 'center',
  },
  tagline: {
    marginTop: 6,
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
  },
  loader: {marginTop: 18},
});
