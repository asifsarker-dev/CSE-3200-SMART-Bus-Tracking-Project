import React, { useCallback, useEffect, useMemo, useState } from 'react';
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

const RISK_BADGE = {
  NONE: { label: 'No Leakage', bg: COLORS.successBg, fg: COLORS.successText },
  LOW: { label: 'Low Risk', bg: COLORS.warningBg, fg: COLORS.warningText },
  HIGH: { label: 'High Risk', bg: COLORS.dangerBg, fg: COLORS.danger },
};

// FR-10, FR-11: Shift collection history & revenue leakage audit screen
export default function ShiftHistoryScreen({ onBack }) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadHistory = useCallback(async () => {
    setErrorMsg('');
    try {
      const res = await apiClient.get('/reports/audit');
      setReports(res.data.reports || []);
    } catch {
      setErrorMsg('Unable to load shift history. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadHistory();
  }, [loadHistory]);

  const totals = useMemo(() => {
    return reports.reduce(
      (acc, r) => {
        acc.revenue += r.totalRevenue || 0;
        acc.tickets += r.totalTicketsIssued || 0;
        return acc;
      },
      { revenue: 0, tickets: 0 }
    );
  }, [reports]);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Shift &amp; Collection History</Text>
          <Text style={styles.subtitle}>Revenue &amp; Leakage Audit (FR-10, FR-11)</Text>
        </View>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={onBack}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Back to previous screen"
        >
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Sessions</Text>
          <Text style={styles.summaryValue}>{reports.length}</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Tickets</Text>
          <Text style={styles.summaryValue}>{totals.tickets}</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Collected</Text>
          <Text style={styles.summaryValue}>{totals.revenue} ৳</Text>
        </View>
      </View>

      {errorMsg ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.secondary} style={styles.loader} />
      ) : reports.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No shift sessions recorded yet.</Text>
        </View>
      ) : (
        reports.map((item) => {
          const risk = RISK_BADGE[item.leakageRisk] || RISK_BADGE.NONE;
          const isActive = item.status === 'ACTIVE';
          return (
            <View key={item.tripId} style={styles.card}>
              <View style={styles.cardTopRow}>
                <Text style={styles.statusText}>
                  {isActive ? 'ACTIVE SHIFT' : 'CLOSED SHIFT'}
                </Text>
                <View style={[styles.badge, { backgroundColor: risk.bg }]}>
                  <Text style={[styles.badgeText, { color: risk.fg }]}>{risk.label}</Text>
                </View>
              </View>

              <Text style={styles.revenueText}>{item.totalRevenue} BDT</Text>
              <Text style={styles.metaText}>
                Tickets Issued: {item.totalTicketsIssued} | Sensor Boardings: {item.totalSensorBoardings} | Discrepancy: {item.discrepancy}
              </Text>
              {item.startTime ? (
                <Text style={styles.timeText}>
                  Started: {new Date(item.startTime).toLocaleString()}
                </Text>
              ) : null}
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
  summaryRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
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
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.sm,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.secondary,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  revenueText: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  timeText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
  },
});
