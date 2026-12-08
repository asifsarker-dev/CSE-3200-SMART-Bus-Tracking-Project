import React, { useState } from 'react';
import { SafeAreaView, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import LoginScreen from './src/screens/LoginScreen';
import TicketingScreen from './src/screens/TicketingScreen';
import TicketReceiptScreen from './src/screens/TicketReceiptScreen';
import CommuterScreen from './src/screens/CommuterScreen';
import ShiftHistoryScreen from './src/screens/ShiftHistoryScreen';
import { COLORS } from './src/theme/tokens';

function AppNavigator() {
  const { activeTrip, user } = useAuth();
  const [lastIssuedTicket, setLastIssuedTicket] = useState(null);
  const [mode, setMode] = useState('CONDUCTOR');
  const [showHistory, setShowHistory] = useState(false);

  if (showHistory && user) {
    return <ShiftHistoryScreen onBack={() => setShowHistory(false)} />;
  }

  if (mode === 'COMMUTER' && !activeTrip) {
    return <CommuterScreen onBackToConductor={() => setMode('CONDUCTOR')} />;
  }

  if (!activeTrip) {
    return (
      <LoginScreen
        onOpenCommuterView={() => setMode('COMMUTER')}
        onOpenHistory={() => setShowHistory(true)}
      />
    );
  }

  if (lastIssuedTicket) {
    return (
      <TicketReceiptScreen
        ticketData={lastIssuedTicket}
        onDone={() => setLastIssuedTicket(null)}
      />
    );
  }

  return (
    <TicketingScreen
      onTicketIssued={setLastIssuedTicket}
      onOpenHistory={() => setShowHistory(true)}
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SafeAreaView style={styles.root}>
        <StatusBar style="dark" />
        <AppNavigator />
      </SafeAreaView>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
});
