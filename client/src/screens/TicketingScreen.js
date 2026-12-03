import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import apiClient from '../services/apiClient';

const CATEGORIES = ['REGULAR', 'STUDENT', 'SENIOR'];

// FR-02, FR-03, FR-10, NFR-04: Stop-to-stop fare selection & tap-to-issue UI
export default function TicketingScreen({ onTicketIssued }) {
  const { activeTrip, activeRoute, setActiveTrip, endShift } = useAuth();
  const stops = activeRoute?.stops || [];

  const [fromStopId, setFromStopId] = useState(stops[0]?.stopId || '');
  const [toStopId, setToStopId] = useState(stops[stops.length - 1]?.stopId || '');
  const [category, setCategory] = useState('REGULAR');
  const [farePreview, setFarePreview] = useState(null);
  const [issuing, setIssuing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadFare() {
      if (!activeRoute?._id || !fromStopId || !toStopId || fromStopId === toStopId) {
        setFarePreview(null);
        return;
      }
      try {
        const res = await apiClient.get('/fares/calculate', {
          params: {
            routeId: activeRoute._id,
            fromStopId,
            toStopId,
            passengerCategory: category,
          },
        });
        if (!cancelled) setFarePreview(res.data);
      } catch {
        if (!cancelled) setFarePreview(null);
      }
    }
    loadFare();
    return () => {
      cancelled = true;
    };
  }, [activeRoute?._id, fromStopId, toStopId, category]);

  async function handleIssueTicket() {
    if (!fromStopId || !toStopId || fromStopId === toStopId) {
      Alert.alert('Invalid Stops', 'Boarding and destination stops must be different.');
      return;
    }
    setIssuing(true);
    try {
      const res = await apiClient.post('/tickets/issue', {
        tripId: activeTrip._id,
        fromStopId,
        toStopId,
        passengerCategory: category,
        passengerCount: 1,
      });
      setActiveTrip((prev) => ({
        ...prev,
        totalTicketsIssued: res.data.tripTotals.totalTicketsIssued,
        totalRevenue: res.data.tripTotals.totalRevenue,
      }));
      onTicketIssued(res.data);
    } catch (err) {
      Alert.alert('Ticket Issue Failed', err.response?.data?.error || 'Could not issue ticket.');
    } finally {
      setIssuing(false);
    }
  }

  async function handleEndShift() {
    try {
      const summary = await endShift();
      if (summary) {
        Alert.alert(
          'Shift Closed',
          `Tickets: ${summary.totalTicketsIssued}\nTotal Revenue: ${summary.totalRevenue} BDT`
        );
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Could not close shift.');
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerCard}>
        <Text style={styles.routeTitle}>{activeRoute?.routeCode}: {activeRoute?.routeName}</Text>
        <Text style={styles.shiftStats}>
          Tickets: {activeTrip?.totalTicketsIssued || 0} | Cash: {activeTrip?.totalRevenue || 0} BDT
        </Text>
      </View>

      <Text style={styles.sectionLabel}>Boarding Stop</Text>
      <View style={styles.grid}>
        {stops.map((stop) => (
          <TouchableOpacity
            key={`from-${stop.stopId}`}
            style={[styles.stopBtn, fromStopId === stop.stopId && styles.stopSelected]}
            onPress={() => setFromStopId(stop.stopId)}
          >
            <Text style={fromStopId === stop.stopId ? styles.stopTextSelected : styles.stopText}>
              {stop.stopName}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.sectionLabel}>Destination Stop</Text>
      <View style={styles.grid}>
        {stops.map((stop) => (
          <TouchableOpacity
            key={`to-${stop.stopId}`}
            style={[styles.stopBtn, toStopId === stop.stopId && styles.stopSelected]}
            onPress={() => setToStopId(stop.stopId)}
          >
            <Text style={toStopId === stop.stopId ? styles.stopTextSelected : styles.stopText}>
              {stop.stopName}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.sectionLabel}>Passenger Type</Text>
      <View style={styles.row}>
        {CATEGORIES.map((item) => (
          <TouchableOpacity
            key={item}
            style={[styles.catBtn, category === item && styles.catSelected]}
            onPress={() => setCategory(item)}
          >
            <Text style={category === item ? styles.stopTextSelected : styles.stopText}>{item}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.fareBox}>
        <Text style={styles.fareLabel}>Calculated Fare</Text>
        <Text style={styles.fareAmount}>
          {farePreview ? `${farePreview.totalFare} BDT (${farePreview.distanceKm} km)` : 'Select valid stops'}
        </Text>
      </View>

      <TouchableOpacity style={styles.issueBtn} onPress={handleIssueTicket} disabled={issuing}>
        {issuing ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.issueBtnText}>Confirm & Issue Ticket</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity style={styles.endShiftBtn} onPress={handleEndShift}>
        <Text style={styles.endShiftText}>End Shift & Settle</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 16, backgroundColor: '#F4F6F8' },
  headerCard: { backgroundColor: '#0F172A', borderRadius: 12, padding: 16, marginBottom: 14 },
  routeTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  shiftStats: { color: '#99F6E4', fontSize: 14, fontWeight: '600', marginTop: 4 },
  sectionLabel: { fontSize: 14, fontWeight: '700', color: '#1E293B', marginTop: 10, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stopBtn: {
    minHeight: 48,
    minWidth: '47%',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  stopSelected: { backgroundColor: '#1D4ED8', borderColor: '#1D4ED8' },
  stopText: { color: '#0F172A', fontSize: 14, fontWeight: '600', textAlign: 'center' },
  stopTextSelected: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  row: { flexDirection: 'row', gap: 8 },
  catBtn: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  catSelected: { backgroundColor: '#0369A1', borderColor: '#0369A1' },
  fareBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
  },
  fareLabel: { fontSize: 13, color: '#475569', fontWeight: '600' },
  fareAmount: { fontSize: 22, color: '#0F172A', fontWeight: '800', marginTop: 4 },
  issueBtn: {
    minHeight: 56,
    borderRadius: 12,
    backgroundColor: '#0F766E',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  issueBtnText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  endShiftBtn: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DC2626',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
    backgroundColor: '#FFFFFF',
  },
  endShiftText: { color: '#DC2626', fontSize: 15, fontWeight: '700' },
});
