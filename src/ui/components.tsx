import React from 'react';
import {
  Pressable,
  StyleSheet,
  StatusBar,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import {colors} from './navTheme';

export function Screen({children}: {children: React.ReactNode}) {
  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
      {children}
    </SafeAreaView>
  );
}

export function Title({children}: {children: React.ReactNode}) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Body({children}: {children: React.ReactNode}) {
  return <Text style={styles.body}>{children}</Text>;
}

export function Field({
  label,
  value,
  onChangeText,
  secureTextEntry,
  error,
  autoCapitalize = 'none',
  autoCorrect = false,
  autoComplete,
  keyboardType,
  textContentType,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  secureTextEntry?: boolean;
  error?: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoCorrect?: boolean;
  autoComplete?: TextInputProps['autoComplete'];
  keyboardType?: KeyboardTypeOptions;
  textContentType?: TextInputProps['textContentType'];
}) {
  return (
    <View style={{marginTop: 12}}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        autoComplete={autoComplete}
        keyboardType={keyboardType}
        textContentType={textContentType}
        style={[styles.input, !!error && styles.inputError]}
      />
      {!!error && <Text style={styles.fieldError}>{error}</Text>}
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  style,
  left,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'danger' | 'secondary';
  disabled?: boolean;
  style?: ViewStyle;
  left?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        variant === 'primary' && styles.primary,
        variant === 'danger' && styles.danger,
        variant === 'secondary' && styles.secondary,
        disabled && {opacity: 0.6},
        style,
      ]}>
      <View style={styles.buttonInner}>
        {!!left && <View style={{marginRight: 10}}>{left}</View>}
        <Text style={styles.buttonText}>{title}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, padding: 18, backgroundColor: colors.bg},
  title: {fontSize: 24, fontWeight: '900', color: colors.text, letterSpacing: 0.2},
  body: {fontSize: 14, color: '#cbd5e1', marginTop: 8},
  label: {fontSize: 12, color: colors.muted, marginBottom: 6},
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    backgroundColor: colors.card,
  },
  inputError: {
    borderColor: colors.danger,
  },
  fieldError: {
    marginTop: 6,
    fontSize: 12,
    color: '#fca5a5',
  },
  button: {
    marginTop: 14,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primary: {backgroundColor: '#2563eb'},
  danger: {backgroundColor: '#dc2626'},
  secondary: {backgroundColor: '#334155'},
  buttonInner: {flexDirection: 'row', alignItems: 'center'},
  buttonText: {color: '#fff', fontWeight: '700'},
});
