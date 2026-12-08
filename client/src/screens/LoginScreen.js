import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import apiClient from '../services/apiClient';
import useReducedMotion from '../hooks/useReducedMotion';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';

// FR-01, POL-01: Conductor login and Bus/Route shift binding with inline validation & animations
export default function LoginScreen({ onOpenCommuterView, onOpenHistory }) {
  const { user, login, startShift, logout } = useAuth();
  const reduceMotion = useReducedMotion();
  const [username, setUsername] = useState('conductor1');
  const [password, setPassword] = useState('1234');
  const [routes, setRoutes] = useState([]);
  const [buses, setBuses] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [selectedBusId, setSelectedBusId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const passwordRef = useRef(null);
  const fadeAnim = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      fadeAnim.setValue(1);
      return;
    }
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [user, reduceMotion, fadeAnim]);

  const handleLogin = useCallback(async () => {
    const trimmed = username.trim();
    if (!trimmed || !password) {
      setErrorMsg('Please enter both username and password.');
      return;
    }
    setErrorMsg('');
    setLoading(true);
    try {
      await login(trimmed, password);
      const res = await apiClient.get('/routes');
      const fetchedRoutes = res.data.routes || [];
      const fetchedBuses = res.data.buses || [];
      setRoutes(fetchedRoutes);
      setBuses(fetchedBuses);
      if (fetchedRoutes[0]) setSelectedRouteId(fetchedRoutes[0]._id);
      if (fetchedBuses[0]) setSelectedBusId(fetchedBuses[0]._id);
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Could not reach server. Check your connection.');
    } finally {
      setLoading(false);
    }
  }, [username, password, login]);

  const handleStartShift = useCallback(async () => {
    if (!selectedBusId || !selectedRouteId) {
      setErrorMsg('Please select both a bus and a route before starting.');
      return;
    }
    setErrorMsg('');
    setLoading(true);
    try {
      await startShift({ busId: selectedBusId, routeId: selectedRouteId, direction: 'UP' });
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Shift start failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [selectedBusId, selectedRouteId, startShift]);

  const handleLogout = useCallback(() => {
    setErrorMsg('');
    logout();
  }, [logout]);

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Smart Bus E-Ticketing</Text>
        <Text style={styles.subtitle}>Conductor Portal (CSE 3200)</Text>

        {errorMsg ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        <Animated.View style={[styles.card, { opacity: fadeAnim }]}>
          {!user ? (
            <>
              <Text style={styles.label}>Username</Text>
              <TextInput
                style={styles.input}
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                placeholder="Enter conductor username"
                placeholderTextColor={COLORS.textMuted}
                accessibilityLabel="Conductor username"
              />

              <Text style={styles.label}>Password / PIN</Text>
              <TextInput
                ref={passwordRef}
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                returnKeyType="done"
                onSubmitEditing={handleLogin}
                placeholder="Enter password"
                placeholderTextColor={COLORS.textMuted}
                accessibilityLabel="Conductor password or PIN"
              />

              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.btnDisabled]}
                onPress={handleLogin}
                disabled={loading}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Log in to conductor portal"
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.textInverse} />
                ) : (
                  <Text style={styles.btnText}>Log In</Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.sectionTitle}>Welcome, {user.name}</Text>

              <Text style={styles.label}>Select Bus</Text>
              {buses.map((bus) => {
                const isSelected = selectedBusId === bus._id;
                return (
                  <TouchableOpacity
                    key={bus._id}
                    style={[styles.optionBtn, isSelected && styles.optionSelected]}
                    onPress={() => setSelectedBusId(bus._id)}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={`Bus ${bus.registrationNumber}, ${bus.seatingCapacity} seats`}
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text style={isSelected ? styles.optionTextSelected : styles.optionText}>
                      {bus.registrationNumber} ({bus.seatingCapacity} seats)
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <Text style={styles.label}>Select Route</Text>
              {routes.map((route) => {
                const isSelected = selectedRouteId === route._id;
                return (
                  <TouchableOpacity
                    key={route._id}
                    style={[styles.optionBtn, isSelected && styles.optionSelected]}
                    onPress={() => setSelectedRouteId(route._id)}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={`Route ${route.routeCode}: ${route.routeName}`}
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text style={isSelected ? styles.optionTextSelected : styles.optionText}>
                      {route.routeCode}: {route.routeName}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.btnDisabled]}
                onPress={handleStartShift}
                disabled={loading}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Start active bus shift"
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.textInverse} />
                ) : (
                  <Text style={styles.btnText}>Start Shift</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={handleLogout}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Switch conductor account"
              >
                <Text style={styles.secondaryBtnText}>Switch Account</Text>
              </TouchableOpacity>

              {onOpenHistory ? (
                <TouchableOpacity
                  style={styles.commuterBtn}
                  onPress={onOpenHistory}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel="View shift collection history and audit"
                >
                  <Text style={styles.commuterBtnText}>View Shift History &amp; Audit</Text>
                </TouchableOpacity>
              ) : null}
            </>
          )}
          {onOpenCommuterView ? (
            <TouchableOpacity
              style={styles.commuterBtn}
              onPress={onOpenCommuterView}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Open Commuter Live Bus Crowd View"
            >
              <Text style={styles.commuterBtnText}>Commuter View: Check Bus Crowd</Text>
            </TouchableOpacity>
          ) : null}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flexGrow: 1,
    padding: SPACING.xl,
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: SPACING.xl,
  },
  errorBanner: {
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 18,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    minHeight: TOUCH_TARGET.minHeight,
    fontSize: 16,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.surface,
  },
  optionBtn: {
    minHeight: TOUCH_TARGET.minHeight,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.sm,
    backgroundColor: COLORS.surfaceMuted,
  },
  optionSelected: {
    backgroundColor: COLORS.secondary,
    borderColor: COLORS.secondary,
  },
  optionText: {
    fontSize: 15,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  optionTextSelected: {
    fontSize: 15,
    color: COLORS.textInverse,
    fontWeight: '700',
  },
  primaryBtn: {
    minHeight: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
  },
  btnDisabled: {
    backgroundColor: COLORS.disabledBg,
  },
  btnText: {
    color: COLORS.textInverse,
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryBtn: {
    minHeight: TOUCH_TARGET.minHeight,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryBtnText: {
    color: COLORS.textMuted,
    fontSize: 15,
    fontWeight: '600',
  },
  commuterBtn: {
    minHeight: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.md,
    backgroundColor: COLORS.surfaceMuted,
  },
  commuterBtnText: {
    color: COLORS.secondary,
    fontSize: 15,
    fontWeight: '700',
  },
});
