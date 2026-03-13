/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React from 'react';
import {SafeAreaProvider} from 'react-native-safe-area-context';

import {AuthProvider} from './src/state/AuthProvider';
import {AppNavigator} from './src/navigation/AppNavigator';
import {BootstrapEffects} from './src/state/BootstrapEffects';

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <BootstrapEffects />
        <AppNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
