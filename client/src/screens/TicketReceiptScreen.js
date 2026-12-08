import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import useReducedMotion from '../hooks/useReducedMotion';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';

// FR-03, VAL-01, POL-01: High-contrast digital ticket receipt with smooth entrance animation
export default function TicketReceiptScreen({ ticketData, onDone }) {
  const { ticket, qrPayload } = ticketData;
  const reduceMotion = useReducedMotion();

  const scaleAnim = useRef(new Animated.Value(reduceMotion ? 1 : 0.94)).current;
  const opacityAnim = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      scaleAnim.setValue(1);
      opacityAnim.setValue(1);
      return;
    }
    Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 7,
        tension: 100,
        useNativeDriver: true,
      }),
    ]).start();
  }, [reduceMotion, scaleAnim, opacityAnim]);

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.receiptCard,
          { opacity: opacityAnim, transform: [{ scale: scaleAnim }] },
        ]}
      >
        <Text style={[styles.badge, ticket.issuedOffline && styles.offlineBadge]}>
          {ticket.issuedOffline ? 'OFFLINE — PENDING SYNC' : 'DIGITAL E-TICKET (VALID)'}
        </Text>
        <Text style={styles.fare}>{ticket.fareAmount} BDT</Text>
        <Text style={styles.routeText}>
          {ticket.fromStopId} → {ticket.toStopId} ({ticket.passengerCategory}
          {ticket.passengerCount > 1 ? ` × ${ticket.passengerCount}` : ''})
        </Text>

        <View style={styles.qrWrapper}>
          <QRCode
            value={qrPayload || ticket.ticketUuid}
            size={180}
            color={COLORS.textPrimary}
            backgroundColor={COLORS.surface}
          />
        </View>

        <Text style={styles.uuid}>ID: {ticket.ticketUuid}</Text>
        <Text style={styles.meta}>Issued: {new Date(ticket.issuedAt).toLocaleString()}</Text>
      </Animated.View>

      <TouchableOpacity
        style={styles.doneBtn}
        onPress={onDone}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Return to ticketing screen to issue next ticket"
      >
        <Text style={styles.doneBtnText}>Issue Next Ticket</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: SPACING.xl,
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
  receiptCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: 22,
    alignItems: 'center',
    elevation: 3,
  },
  badge: {
    backgroundColor: COLORS.successBg,
    color: COLORS.successText,
    fontWeight: '800',
    fontSize: 13,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    marginBottom: 10,
  },
  offlineBadge: {
    backgroundColor: COLORS.warningBg,
    color: COLORS.warningText,
  },
  fare: {
    fontSize: 32,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  routeText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    marginBottom: 18,
    textAlign: 'center',
  },
  qrWrapper: {
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: RADIUS.md,
  },
  uuid: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 14,
    fontWeight: '600',
  },
  meta: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
  },
  doneBtn: {
    minHeight: TOUCH_TARGET.primaryHeight,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.secondary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.xl,
  },
  doneBtnText: {
    color: COLORS.textInverse,
    fontSize: 16,
    fontWeight: '700',
  },
});
