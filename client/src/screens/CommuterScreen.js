import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import apiClient from '../services/apiClient';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';

const CROWD_BADGE = {
  SEATS_AVAILABLE: {
    label: 'Seats Available',
    bg: COLORS.successBg,
    fg: COLORS.successText,
  },
  STANDING_ONLY: {
    label: 'Standing Room Only',
    bg: COLORS.warningBg,
    fg: COLORS.warningText,
  },
  OVERCROWDED: {
    label: 'Overcrowded / Full',
    bg: COLORS.dangerBg,
    fg: COLORS.danger,
  },
};

// FR-09, TSK-503: Commuter live route status & bus crowd-density view
export default function CommuterScreen({ onBackToConductor }) {
  const [routes, setRoutes] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = useCallback(async (routeIdParam = selectedRouteId) => {
    setErrorMsg('');
    try {
      let targetRouteId = routeIdParam;
      if (routes.length === 0) {
        const routeRes = await apiClient.get('/routes');
        const fetchedRoutes = routeRes.data.routes || [];
        setRoutes(fetchedRoutes);
        if (!targetRouteId && fetchedRoutes[0]) {
          targetRouteId = fetchedRoutes[0]._id;
          setSelectedRouteId(targetRouteId);
        }
      }

      const occRes = await apiClient.get('/buses/occupancy', {
        params: targetRouteId ? { routeId: targetRouteId } : {},
      });
      setBuses(occRes.data.buses || []);
    } catch {
      setErrorMsg('Unable to fetch live bus occupancy. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [routes.length, selectedRouteId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelectRoute = useCallback(
    (routeId) => {
      setSelectedRouteId(routeId);
      setLoading(true);
      loadData(routeId);
    },
    [loadData]
  );

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadData(selectedRouteId);
  }, [loadData, selectedRouteId]);

  const selectedRoute = routes.find((r) => r._id === selectedRouteId);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Live Bus Crowd Status</Text>
          <Text style={styles.subtitle}>Commuter Route View (FR-09)</Text>
        </View>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={onBackToConductor}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Switch to Conductor Portal"
        >
          <Text style={styles.backBtnText}>Conductor</Text>
        </TouchableOpacity>
      </View>

      {errorMsg ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      ) : null}

      <Text style={styles.sectionLabel}>Select Route</Text>
      <View style={styles.routeList}>
        {routes.map((route) => {
          const isSelected = route._id === selectedRouteId;
          return (
            <TouchableOpacity
              key={route._id}
              style={[styles.routeBtn, isSelected && styles.routeBtnSelected]}
              onPress={() => handleSelectRoute(route._id)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`Route ${route.routeCode}: ${route.routeName}`}
              accessibilityState={{ selected: isSelected }}
            >
              <Text style={isSelected ? styles.routeTextSelected : styles.routeText}>
                {route.routeCode}: {route.routeName}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {selectedRoute?.stops?.length ? (
        <View style={styles.stopsCard}>
          <Text style={styles.stopsLabel}>Route Stops</Text>
          <Text style={styles.stopsChain}>
            {selectedRoute.stops.map((s) => s.stopName).join('  →  ')}
          </Text>
        </View>
      ) : null}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionLabel}>Active Buses on Route</Text>
        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={handleRefresh}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Refresh live occupancy"
        >
          <Text style={styles.refreshBtnText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.secondary} style={styles.loader} />
      ) : buses.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No active buses running on this route right now.</Text>
        </View>
      ) : (
        buses.map((bus) => {
          const tier = CROWD_BADGE[bus.crowdTier] || CROWD_BADGE.SEATS_AVAILABLE;
          return (
            <View key={bus.busId} style={styles.busCard}>
              <View style={styles.busTopRow}>
                <Text style={styles.busReg}>{bus.registrationNumber}</Text>
                <View style={[styles.crowdBadge, { backgroundColor: tier.bg }]}>
                  <Text style={[styles.crowdText, { color: tier.fg }]}>{tier.label}</Text>
                </View>
              </View>
              <Text style={styles.busMetrics}>
                Passengers: {bus.currentOccupancy} / {bus.maxTotalCapacity} ({bus.occupancyRate}%)
              </Text>
              <Text style={styles.busSeats}>
                Seating Capacity: {bus.seatingCapacity} seats
              </Text>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: SPACING.lg,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.headerDark,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  title: {
    color: COLORS.textInverse,
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    color: COLORS.accentTeal,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  backBtn: {
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.secondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backBtnText: {
    color: COLORS.textInverse,
    fontSize: 13,
    fontWeight: '700',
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
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  routeList: {
    gap: SPACING.sm,
  },
  routeBtn: {
    minHeight: TOUCH_TARGET.minHeight,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  routeBtnSelected: {
    backgroundColor: COLORS.secondary,
    borderColor: COLORS.secondary,
  },
  routeText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  routeTextSelected: {
    color: COLORS.textInverse,
    fontSize: 14,
    fontWeight: '700',
  },
  stopsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  stopsLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  stopsChain: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  refreshBtn: {
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    backgroundColor: COLORS.surface,
  },
  refreshBtnText: {
    color: COLORS.secondary,
    fontSize: 13,
    fontWeight: '700',
  },
  loader: {
    marginTop: SPACING.xxl,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  busCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.sm,
  },
  busTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  busReg: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: SPACING.sm,
  },
  crowdBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  crowdText: {
    fontSize: 12,
    fontWeight: '800',
  },
  busMetrics: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  busSeats: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
});
