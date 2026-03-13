import React, {useMemo, useState} from 'react';
import {KeyboardAvoidingView, Platform, StyleSheet, Text, View} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import {Body, Button, Field, Screen, Title} from '../ui/components';
import {signInEmailPassword} from '../firebase/authApi';
import {colors} from '../ui/navTheme';

export function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();

  const demo = useMemo(
    () => ({
      admin: {email: 'admin@timerapp.demo', password: 'Timer@1234'},
      user: {email: 'user@timerapp.demo', password: 'Timer@1234'},
    }),
    []
  );

  function resetErrors() {
    setEmailError(undefined);
    setPasswordError(undefined);
    setFormError(undefined);
  }

  async function onLogin() {
    resetErrors();

    const cleanEmail = email.trim();
    const cleanPassword = password;

    let hasError = false;
    if (!cleanEmail) {
      setEmailError('Email is required.');
      hasError = true;
    } else if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setEmailError('Enter a valid email address.');
      hasError = true;
    }

    if (!cleanPassword) {
      setPasswordError('Password is required.');
      hasError = true;
    } else if (cleanPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      hasError = true;
    }

    if (hasError) return;

    setBusy(true);
    try {
      await signInEmailPassword(cleanEmail, cleanPassword);
    } catch (e: any) {
      const code = String(e?.code ?? '');
      const message = String(e?.message ?? 'Login failed.');

      if (code.includes('auth/invalid-email')) setEmailError('Enter a valid email address.');
      else if (code.includes('auth/user-not-found')) setEmailError('No account found for this email.');
      else if (code.includes('auth/wrong-password')) setPasswordError('Incorrect password.');
      else if (code.includes('auth/too-many-requests'))
        setFormError('Too many attempts. Try again later.');
      else setFormError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{flex: 1}}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.brandIcon}>
              <Feather name="clock" size={20} color={colors.primary} />
            </View>
            <Text style={styles.brandText}>Timer Tracker</Text>
          </View>
          <Title>Welcome back</Title>
          <Body>Sign in to continue.</Body>
        </View>

        <View style={styles.card}>
          {!!formError && <Text style={styles.formError}>{formError}</Text>}

          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            error={emailError}
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            error={passwordError}
            secureTextEntry
            autoComplete="password"
            textContentType="password"
          />

          <Button title={busy ? 'Signing in…' : 'Login'} disabled={busy} onPress={onLogin} />

          <View style={styles.demo}>
            <Text style={styles.demoTitle}>Demo credentials</Text>
            <Body>Tap to autofill (create these users in Firebase first).</Body>
            <View style={styles.demoButtons}>
              <Button
                title="Use Admin Demo"
                variant="secondary"
                left={<Feather name="shield" size={18} color="#fff" />}
                onPress={() => {
                  resetErrors();
                  setEmail(demo.admin.email);
                  setPassword(demo.admin.password);
                }}
                style={{flex: 1}}
              />
              <Button
                title="Use User Demo"
                variant="secondary"
                left={<Feather name="user" size={18} color="#fff" />}
                onPress={() => {
                  resetErrors();
                  setEmail(demo.user.email);
                  setPassword(demo.user.password);
                }}
                style={{flex: 1}}
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: 12,
  },
  brand: {flexDirection: 'row', alignItems: 'center', marginBottom: 10},
  brandIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(96,165,250,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  brandText: {color: colors.text, fontWeight: '900', fontSize: 16, letterSpacing: 0.2},
  card: {
    marginTop: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    padding: 16,
  },
  formError: {
    color: '#fca5a5',
    fontSize: 13,
    marginBottom: 6,
  },
  demo: {
    marginTop: 18,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  demoTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 6,
  },
  demoButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
});
