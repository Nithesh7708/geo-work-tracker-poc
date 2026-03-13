import React from 'react';
import {ActivityIndicator, View} from 'react-native';

export function SplashScreen() {
  return (
    <View style={{flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0b1220'}}>
      <ActivityIndicator />
    </View>
  );
}

