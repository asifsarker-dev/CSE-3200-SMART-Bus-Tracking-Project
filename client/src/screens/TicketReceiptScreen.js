import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

// FR-03, VAL-01: High-contrast digital ticket receipt with QR code
export default function TicketReceiptScreen({ ticketData, onDone }) {
  const { ticket, qrPayload } = ticketData;

  return (
    <View style={styles.container}>
      <View style={styles.receiptCard}>
        <Text style={styles.badge}>DIGITAL E-TICKET (VALID)</Text>
        <Text style={styles.fare}>{ticket.fareAmount} BDT</Text>
        <Text style={styles.routeText}>
          {ticket.fromStopId} → {ticket.toStopId} ({ticket.passengerCategory})
        </Text>

        <View style={styles.qrWrapper}>
          <QRCode value={qrPayload || ticket.ticketUuid} size={180} color="#0F172A" backgroundColor="#FFFFFF" />
        </View>

        <Text style={styles.uuid}>ID: {ticket.ticketUuid}</Text>
        <Text style={styles.meta}>Issued: {new Date(ticket.issuedAt).toLocaleString()}</Text>
      </View>

      <TouchableOpacity style={styles.doneBtn} onPress={onDone}>
        <Text style={styles.doneBtnText}>Issue Next Ticket</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, justifyContent: 'center', backgroundColor: '#F4F6F8' },
  receiptCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 22,
    alignItems: 'center',
    elevation: 3,
  },
  badge: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
    fontWeight: '800',
    fontSize: 13,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 10,
  },
  fare: { fontSize: 32, fontWeight: '800', color: '#0F172A' },
  routeText: { fontSize: 15, fontWeight: '600', color: '#334155', marginTop: 4, marginBottom: 18 },
  qrWrapper: { padding: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10 },
  uuid: { fontSize: 12, color: '#475569', marginTop: 14, fontWeight: '600' },
  meta: { fontSize: 12, color: '#64748B', marginTop: 4 },
  doneBtn: {
    minHeight: 54,
    borderRadius: 12,
    backgroundColor: '#1D4ED8',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
  },
  doneBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
