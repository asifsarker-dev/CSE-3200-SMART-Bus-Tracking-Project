import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import apiClient from '../services/apiClient';
import StopChip from '../components/StopChip';
import useReducedMotion from '../hooks/useReducedMotion';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';

const CATEGORIES = ['REGULAR', 'STUDENT', 'SENIOR'];
const MAX_PASSENGERS = 5;

// FR-02, FR-03, FR-10, NFR-04, POL-01: Optimized stop-to-stop fare selection & tap-to-issue UI
export default function TicketingScreen({ onTicketIssued }) {
  const { activeTrip, activeRoute, setActiveTrip, endShift } = useAuth();
  const reduceMotion = useReducedMotion();
  const stops = useMemo(() => activeRoute?.stops || [], [activeRoute?.stops]);

  const [fromStopId, setFromStopId] = useState(stops[0]?.stopId || '');
  const [toStopId, setToStopId] = useState(stops[stops.length - 1]?.stopId || '');
  const [category, setCategory] = useState('REGULAR');
  const [passengerCount, setPassengerCount] = useState(1);
  const [farePreview, setFarePreview] = useState(null);
  const [fareLoading, setFareLoading] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [endingShift, setEndingShift] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fareScale = useRef(new Animated.Value(1)).current;

  const canIssue = useMemo(
    () => Boolean(fromStopId && toStopId && fromStopId !== toStopId && !issuing && !endingShift),
    [fromStopId, toStopId, issuing, endingShift]
  );

  const pulseFareBox = useCallback(() => {
    if (reduceMotion) return;
    fareScale.setValue(0.97);
    Animated.spring(fareScale, {
      toValue: 1,
      friction: 6,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [reduceMotion, fareScale]);

  useEffect(() => {
    let cancelled = false;
    async function loadFare() {
      if (!activeRoute?._id || !fromStopId || !toStopId || fromStopId === toStopId) {
        setFarePreview(null);
        return;
      }
      setFareLoading(true);
      try {
        const res = await apiClient.get('/fares/calculate', {
          params: {
            routeId: activeRoute._id,
            fromStopId,
            toStopId,
            passengerCategory: category,
          },
        });
        if (!cancelled) {
          setFarePreview(res.data);
          setErrorMsg('');
          pulseFareBox();
        }
      } catch {
        if (!cancelled) {
          setFarePreview(null);
        }
      } finally {
        if (!cancelled) setFareLoading(false);
      }
    }
    loadFare();
    return () => {
      cancelled = true;
    };
  }, [activeRoute?._id, fromStopId, toStopId, category, pulseFareBox]);

  const handleSwapStops = useCallback(() => {
    setFromStopId(toStopId);
    setToStopId(fromStopId);
  }, [fromStopId, toStopId]);

  const decrementPassengers = useCallback(() => {
    setPassengerCount((prev) => Math.max(1, prev - 1));
  }, []);

  const incrementPassengers = useCallback(() => {
    setPassengerCount((prev) => Math.min(MAX_PASSENGERS, prev + 1));
  }, []);

  const handleIssueTicket = useCallback(async () => {
    if (!fromStopId || !toStopId || fromStopId === toStopId) {
      setErrorMsg('Boarding and destination stops must be different.');
      return;
    }
    setErrorMsg('');
    setIssuing(true);
    try {
      const res = await apiClient.post('/tickets/issue', {
        tripId: activeTrip._id,
        fromStopId,
        toStopId,
        passengerCategory: category,
        passengerCount,
      });
      setActiveTrip((prev) => ({
        ...prev,
        totalTicketsIssued: res.data.tripTotals.totalTicketsIssued,
        totalRevenue: res.data.tripTotals.totalRevenue,
      }));
      onTicketIssued(res.data);
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Could not issue ticket. Please retry.');
    } finally {
      setIssuing(false);
    }
  }, [activeTrip._id, fromStopId, toStopId, category, passengerCount, setActiveTrip, onTicketIssued]);

  const executeEndShift = useCallback(async () => {
    setEndingShift(true);
    try {
      const summary = await endShift();
      if (summary) {
        Alert.alert(
          'Shift Closed',
          `Tickets: ${summary.totalTicketsIssued}\nTotal Revenue: ${summary.totalRevenue} BDT`
        );
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Could not close shift.');
    } finally {
      setEndingShift(false);
    }
  }, [endShift]);

  const handleEndShift = useCallback(() => {
    Alert.alert(
      'End Shift & Settle?',
      `Current shift has ${activeTrip?.totalTicketsIssued || 0} tickets (${activeTrip?.totalRevenue || 0} BDT).`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'End Shift', style: 'destructive', onPress: executeEndShift },
      ]
    );
  }, [activeTrip?.totalTicketsIssued, activeTrip?.totalRevenue, executeEndShift]);

  const totalPayable = useMemo(() => {
    if (!farePreview) return null;
    return farePreview.totalFare * passengerCount;
  }, [farePreview, passengerCount]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerCard}>
        <Text style={styles.routeTitle}>
          {activeRoute?.routeCode}: {activeRoute?.routeName}
        </Text>
        <Text style={styles.shiftStats}>
          Tickets: {activeTrip?.totalTicketsIssued || 0} | Cash: {activeTrip?.totalRevenue || 0} BDT
        </Text>
      </View>

      {errorMsg ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      ) : null}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionLabel}>Boarding Stop</Text>
        <TouchableOpacity
          style={styles.swapBtn}
          onPress={handleSwapStops}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Swap boarding and destination stops"
        >
          <Text style={styles.swapBtnText}>Swap Stops</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.grid}>
        {stops.map((stop) => (
          <StopChip
            key={`from-${stop.stopId}`}
            stop={stop}
            selected={fromStopId === stop.stopId}
            roleLabel="Boarding stop"
            onSelect={setFromStopId}
          />
        ))}
      </View>

      <Text style={styles.sectionLabel}>Destination Stop</Text>
      <View style={styles.grid}>
        {stops.map((stop) => (
          <StopChip
            key={`to-${stop.stopId}`}
            stop={stop}
            selected={toStopId === stop.stopId}
            roleLabel="Destination stop"
            onSelect={setToStopId}
          />
        ))}
      </View>

      <Text style={styles.sectionLabel}>Passenger Type</Text>
      <View style={styles.row}>
        {CATEGORIES.map((item) => {
          const isSelected = category === item;
          return (
            <TouchableOpacity
              key={item}
              style={[styles.catBtn, isSelected && styles.catSelected]}
              onPress={() => setCategory(item)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`Passenger type ${item}`}
              accessibilityState={{ selected: isSelected }}
            >
              <Text style={isSelected ? styles.stopTextSelected : styles.stopText}>
                {item}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.stepperRow}>
        <Text style={styles.stepperLabel}>Passengers</Text>
        <View style={styles.stepperControls}>
          <TouchableOpacity
            style={[styles.stepBtn, passengerCount <= 1 && styles.stepBtnDisabled]}
            onPress={decrementPassengers}
            disabled={passengerCount <= 1}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Decrease passenger count"
          >
            <Text style={styles.stepBtnText}>-</Text>
          </TouchableOpacity>
          <Text style={styles.stepCount} accessibilityLabel={`${passengerCount} passengers`}>
            {passengerCount}
          </Text>
          <TouchableOpacity
            style={[styles.stepBtn, passengerCount >= MAX_PASSENGERS && styles.stepBtnDisabled]}
            onPress={incrementPassengers}
            disabled={passengerCount >= MAX_PASSENGERS}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Increase passenger count"
          >
            <Text style={styles.stepBtnText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Animated.View style={[styles.fareBox, { transform: [{ scale: fareScale }] }]}>
        <Text style={styles.fareLabel}>Calculated Fare</Text>
        {fareLoading ? (
          <ActivityIndicator size="small" color={COLORS.secondary} style={styles.fareLoader} />
        ) : (
          <Text style={styles.fareAmount}>
            {totalPayable !== null
              ? `${totalPayable} BDT (${farePreview.distanceKm} km${passengerCount > 1 ? ` x ${passengerCount}` : ''})`
              : 'Select valid stops'}
          </Text>
        )}
      </Animated.View>

      <TouchableOpacity
        style={[styles.issueBtn, !canIssue && styles.issueBtnDisabled]}
        onPress={handleIssueTicket}
        disabled={!canIssue}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Confirm and issue digital ticket"
      >
        {issuing ? (
          <ActivityIndicator color={COLORS.textInverse} />
        ) : (
          <Text style={styles.issueBtnText}>Confirm & Issue Ticket</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.endShiftBtn}
        onPress={handleEndShift}
        disabled={endingShift}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel="End shift and view settlement summary"
      >
        {endingShift ? (
          <ActivityIndicator color={COLORS.danger} />
        ) : (
          <Text style={styles.endShiftText}>End Shift & Settle</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: SPACING.lg,
    backgroundColor: COLORS.background,
  },
  headerCard: {
    backgroundColor: COLORS.headerDark,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: 14,
  },
  routeTitle: {
    color: COLORS.textInverse,
    fontSize: 17,
    fontWeight: '700',
  },
  shiftStats: {
    color: COLORS.accentTeal,
    fontSize: 14,
    fontWeight: '600',
    marginTop: SPACING.xs,
  },
  errorBanner: {
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 6,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 10,
    marginBottom: 6,
  },
  swapBtn: {
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    backgroundColor: COLORS.surface,
  },
  swapBtnText: {
    color: COLORS.secondary,
    fontSize: 13,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  catBtn: {
    flex: 1,
    minHeight: TOUCH_TARGET.minHeight,
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  catSelected: {
    backgroundColor: COLORS.info,
    borderColor: COLORS.info,
  },
  stopText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  stopTextSelected: {
    color: COLORS.textInverse,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  stepperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    marginTop: SPACING.md,
  },
  stepperLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  stepBtn: {
    width: TOUCH_TARGET.minHeight,
    height: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.secondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepBtnDisabled: {
    backgroundColor: COLORS.border,
  },
  stepBtnText: {
    color: COLORS.textInverse,
    fontSize: 20,
    fontWeight: '700',
  },
  stepCount: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    minWidth: 24,
    textAlign: 'center',
  },
  fareBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 14,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    minHeight: 74,
    justifyContent: 'center',
  },
  fareLabel: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  fareLoader: {
    marginTop: 6,
  },
  fareAmount: {
    fontSize: 22,
    color: COLORS.textPrimary,
    fontWeight: '800',
    marginTop: SPACING.xs,
  },
  issueBtn: {
    minHeight: TOUCH_TARGET.primaryHeight,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
  },
  issueBtnDisabled: {
    backgroundColor: COLORS.disabledBg,
  },
  issueBtnText: {
    color: COLORS.textInverse,
    fontSize: 17,
    fontWeight: '700',
  },
  endShiftBtn: {
    minHeight: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.danger,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.md,
    backgroundColor: COLORS.surface,
  },
  endShiftText: {
    color: COLORS.danger,
    fontSize: 15,
    fontWeight: '700',
  },
});
