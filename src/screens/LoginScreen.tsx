import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Animated, Easing, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View} from 'react-native';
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

  const logoPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(logoPulse, {toValue: 1.1, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true}),
        Animated.timing(logoPulse, {toValue: 1, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true}),
      ])
    ).start();
  }, []);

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
        <View style={styles.container}>
          <View style={styles.header}>
            <Animated.View style={[styles.logoContainer, {transform: [{scale: logoPulse}]}]}>
              <View style={styles.logoInner}>
                <Feather name="clock" size={28} color={colors.primary} />
              </View>
            </Animated.View>
            <Title>Geo Work Tracker</Title>
            <Body>Modern workforce management & live tracking</Body>
          </View>

          <View style={styles.formContainer}>
            {!!formError && (
              <View style={styles.errorBanner}>
                <Feather name="alert-circle" size={14} color="#fca5a5" />
                <Text style={styles.formError}>{formError}</Text>
              </View>
            )}

            <Field
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              error={emailError}
              keyboardType="email-address"
              autoComplete="email"
              textContentType="emailAddress"
            />
            <View style={{height: 8}} />
            <Field
              label="Secure Password"
              value={password}
              onChangeText={setPassword}
              error={passwordError}
              secureTextEntry
              autoComplete="password"
              textContentType="password"
            />

            <Button 
              title={busy ? 'Signing in...' : 'Sign In'} 
              disabled={busy} 
              onPress={onLogin}
              style={styles.loginBtn}
            />
          </View>

          <View style={styles.demoSection}>
            <View style={styles.demoHeader}>
              <View style={styles.demoLine} />
              <Text style={styles.demoTitle}>QUICK ACCESS DEMO</Text>
              <View style={styles.demoLine} />
            </View>
            
            <View style={styles.demoGrid}>
              <Pressable
                onPress={() => {
                  resetErrors();
                  setEmail(demo.admin.email);
                  setPassword(demo.admin.password);
                }}
                style={styles.demoPill}>
                <Feather name="shield" size={14} color={colors.primary} />
                <Text style={styles.demoPillText}>Admin Portal</Text>
              </Pressable>
              
              <Pressable
                onPress={() => {
                  resetErrors();
                  setEmail(demo.user.email);
                  setPassword(demo.user.password);
                }}
                style={styles.demoPill}>
                <Feather name="user" size={14} color={colors.primary} />
                <Text style={styles.demoPillText}>User Portal</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, justifyContent: 'flex-start', paddingTop: 20},
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoContainer: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: 'rgba(96,165,250,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(96,165,250,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoInner: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(15,23,42,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  formContainer: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239,68,68,0.1)',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
    gap: 8,
  },
  formError: {
    color: '#fca5a5',
    fontSize: 12,
    fontWeight: '600',
  },
  loginBtn: {
    marginTop: 20,
    height: 50,
    borderRadius: 12,
    backgroundColor: colors.primary,
  },
  demoSection: {
    marginTop: 24,
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  demoLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
    opacity: 0.4,
  },
  demoTitle: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  demoGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  demoPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(31,42,68,0.2)',
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    borderRadius: 10,
  },
  demoPillText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
  },
});

