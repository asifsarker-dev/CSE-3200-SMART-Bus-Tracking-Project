import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import apiClient from '../services/apiClient';

// FR-01: Conductor login and Bus/Route shift binding
export default function LoginScreen() {
  const { user, login, startShift, logout } = useAuth();
  const [username, setUsername] = useState('conductor1');
  const [password, setPassword] = useState('1234');
  const [routes, setRoutes] = useState([]);
  const [buses, setBuses] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [selectedBusId, setSelectedBusId] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!username.trim() || !password) {
      Alert.alert('Missing Fields', 'Please enter username and password.');
      return;
    }
    setLoading(true);
    try {
      await login(username.trim(), password);
      const res = await apiClient.get('/routes');
      setRoutes(res.data.routes || []);
      setBuses(res.data.buses || []);
      if (res.data.routes?.[0]) setSelectedRouteId(res.data.routes[0]._id);
      if (res.data.buses?.[0]) setSelectedBusId(res.data.buses[0]._id);
    } catch (err) {
      Alert.alert('Login Failed', err.response?.data?.error || 'Could not reach server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleStartShift() {
    if (!selectedBusId || !selectedRouteId) {
      Alert.alert('Selection Required', 'Please select both a bus and a route.');
      return;
    }
    setLoading(true);
    try {
      await startShift({ busId: selectedBusId, routeId: selectedRouteId, direction: 'UP' });
    } catch (err) {
      Alert.alert('Cannot Start Shift', err.response?.data?.error || 'Shift start failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Smart Bus E-Ticketing</Text>
      <Text style={styles.subtitle}>Conductor Portal (CSE 3200)</Text>

      {!user ? (
        <View style={styles.card}>
          <Text style={styles.label}>Username</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            placeholder="Enter conductor username"
          />

          <Text style={styles.label}>Password / PIN</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Enter password"
          />

          <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin} disabled={loading}>
            {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnText}>Log In</Text>}
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Welcome, {user.name}</Text>
          <Text style={styles.label}>Select Bus</Text>
          {buses.map((bus) => (
            <TouchableOpacity
              key={bus._id}
              style={[styles.optionBtn, selectedBusId === bus._id && styles.optionSelected]}
              onPress={() => setSelectedBusId(bus._id)}
            >
              <Text style={selectedBusId === bus._id ? styles.optionTextSelected : styles.optionText}>
                {bus.registrationNumber} ({bus.seatingCapacity} seats)
              </Text>
            </TouchableOpacity>
          ))}

          <Text style={styles.label}>Select Route</Text>
          {routes.map((route) => (
            <TouchableOpacity
              key={route._id}
              style={[styles.optionBtn, selectedRouteId === route._id && styles.optionSelected]}
              onPress={() => setSelectedRouteId(route._id)}
            >
              <Text style={selectedRouteId === route._id ? styles.optionTextSelected : styles.optionText}>
                {route.routeCode}: {route.routeName}
              </Text>
            </TouchableOpacity>
          ))}

          <TouchableOpacity style={styles.primaryBtn} onPress={handleStartShift} disabled={loading}>
            {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnText}>Start Shift</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryBtn} onPress={logout}>
            <Text style={styles.secondaryBtnText}>Switch Account</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, justifyContent: 'center', backgroundColor: '#F4F6F8' },
  title: { fontSize: 26, fontWeight: '700', color: '#0F172A', textAlign: 'center' },
  subtitle: { fontSize: 14, color: '#475569', textAlign: 'center', marginBottom: 24 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 18, elevation: 2 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  label: { fontSize: 14, fontWeight: '600', color: '#1E293B', marginTop: 10, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    minHeight: 48,
    fontSize: 16,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  optionBtn: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginBottom: 8,
    backgroundColor: '#F8FAFC',
  },
  optionSelected: { backgroundColor: '#1D4ED8', borderColor: '#1D4ED8' },
  optionText: { fontSize: 15, color: '#0F172A', fontWeight: '500' },
  optionTextSelected: { fontSize: 15, color: '#FFFFFF', fontWeight: '700' },
  primaryBtn: {
    minHeight: 52,
    borderRadius: 10,
    backgroundColor: '#0F766E',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  btnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  secondaryBtn: {
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryBtnText: { color: '#475569', fontSize: 15, fontWeight: '600' },
});
