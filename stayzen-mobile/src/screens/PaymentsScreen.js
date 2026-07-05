import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, ActivityIndicator
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';

export default function PaymentsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    const q = query(collection(db, 'payments'), where('userId', '==', user.uid));
    const unsub = onSnapshot(q, snap => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setPayments(data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
      setLoading(false);
    });
    return unsub;
  }, [user]);

  const totalPaid = payments.filter(p => p.status === 'paid').reduce((s, p) => s + (p.amount || 0), 0);
  const totalPending = payments.filter(p => p.status === 'pending').reduce((s, p) => s + (p.amount || 0), 0);

  const statusColor = {
    paid: { bg: 'rgba(16,185,129,0.15)', text: '#10B981', icon: 'checkmark-circle-outline' },
    pending: { bg: 'rgba(245,158,11,0.15)', text: '#F59E0B', icon: 'time-outline' },
    failed: { bg: 'rgba(239,68,68,0.15)', text: '#EF4444', icon: 'close-circle-outline' },
  };

  if (!user) {
    return (
      <View style={[styles.payContainer, { justifyContent: 'center', alignItems: 'center' }]}>
        <StatusBar barStyle="light-content" />
        
        {/* Back Button */}
        <TouchableOpacity 
          style={[styles.payBackBtn, { top: Math.max(insets.top, 16) }]} 
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>

        <Ionicons name="card-outline" size={56} color={colors.textMuted} />
        <Text style={styles.payEmptyTitle}>Sign in to view payments</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Auth')} style={styles.paySignInBtnWrap}>
          <LinearGradient colors={['#45A194', '#003366']} style={styles.paySignInBtn}>
            <Text style={styles.paySignInText}>Sign In</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.payContainer}>
      <StatusBar barStyle="light-content" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.payScroll}>
        <LinearGradient colors={['#0F0F1A', '#1A1A2E']} style={[styles.payHeader, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
          <View style={styles.payHeaderTop}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.payHeaderBackBtn}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>
            <View>
              <Text style={styles.payHeaderTitle}>Payments</Text>
              <Text style={styles.payHeaderSub}>Track your rent payments</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Summary Cards */}
        <View style={styles.paySummaryRow}>
          <LinearGradient colors={['#10B98120', '#05966910']} style={styles.paySummaryCard}>
            <Ionicons name="checkmark-circle-outline" size={24} color="#10B981" />
            <Text style={styles.paySummaryAmount}>₹{totalPaid.toLocaleString()}</Text>
            <Text style={styles.paySummaryLabel}>Total Paid</Text>
          </LinearGradient>
          <LinearGradient colors={['#F59E0B20', '#D9770610']} style={styles.paySummaryCard}>
            <Ionicons name="time-outline" size={24} color="#F59E0B" />
            <Text style={styles.paySummaryAmount}>₹{totalPending.toLocaleString()}</Text>
            <Text style={styles.paySummaryLabel}>Pending</Text>
          </LinearGradient>
        </View>

        <Text style={styles.paySectionTitle}>Transaction History</Text>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : payments.length === 0 ? (
          <View style={styles.payEmptyWrap}>
            <Ionicons name="receipt-outline" size={48} color={colors.textMuted} />
            <Text style={styles.payEmptyTitle}>No payments yet</Text>
            <Text style={styles.payEmptyText}>Your payment history will appear here</Text>
          </View>
        ) : (
          payments.map(p => {
            const sc = statusColor[p.status] || statusColor.pending;
            return (
              <View key={p.id} style={styles.payCard}>
                <View style={[styles.payIcon, { backgroundColor: sc.bg }]}>
                  <Ionicons name={sc.icon} size={22} color={sc.text} />
                </View>
                <View style={styles.payInfo}>
                  <Text style={styles.payCardTitle}>{p.propertyName || 'Rent Payment'}</Text>
                  <Text style={styles.payDate}>
                    {p.createdAt?.toDate?.()?.toLocaleDateString() || 'N/A'}
                  </Text>
                </View>
                <View style={styles.payRight}>
                  <Text style={[styles.payAmount, { color: p.status === 'failed' ? '#EF4444' : '#fff' }]}>
                    ₹{(p.amount || 0).toLocaleString()}
                  </Text>
                  <View style={[styles.payStatusBadge, { backgroundColor: sc.bg }]}>
                    <Text style={[styles.payStatusText, { color: sc.text }]}>
                      {p.status?.charAt(0).toUpperCase() + p.status?.slice(1)}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })
        )}
        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  payContainer: { flex: 1, backgroundColor: colors.background },
  payBackBtn: {
    position: 'absolute',
    left: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  payScroll: { paddingBottom: 100 },
  payHeader: { paddingHorizontal: 20, paddingBottom: 14 },
  payHeaderTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  payHeaderBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  payHeaderTitle: { fontSize: 24, color: '#fff', fontFamily: 'PlusJakartaSans_800ExtraBold' },
  payHeaderSub: { color: colors.textSecondary, fontSize: 13, marginTop: 2, fontFamily: 'PlusJakartaSans_500Medium' },
  paySummaryRow: { flexDirection: 'row', margin: 16, gap: 12 },
  paySummaryCard: {
    flex: 1, borderRadius: 18, padding: 18, alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
  },
  paySummaryAmount: { color: '#fff', fontSize: 20, marginTop: 8, fontFamily: 'PlusJakartaSans_700Bold' },
  paySummaryLabel: { color: colors.textSecondary, fontSize: 12, marginTop: 4, fontFamily: 'PlusJakartaSans_500Medium' },
  paySectionTitle: { color: colors.textSecondary, fontSize: 12, letterSpacing: 1, marginHorizontal: 16, marginBottom: 12, textTransform: 'uppercase', fontFamily: 'PlusJakartaSans_600SemiBold' },
  payEmptyWrap: { alignItems: 'center', padding: 40 },
  payEmptyTitle: { color: '#fff', fontSize: 17, marginTop: 14, marginBottom: 6, fontFamily: 'PlusJakartaSans_700Bold' },
  payEmptyText: { color: colors.textSecondary, textAlign: 'center', fontFamily: 'PlusJakartaSans_500Medium' },
  payCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14,
    padding: 14, marginHorizontal: 16, marginBottom: 10,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
  },
  payIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  payInfo: { flex: 1 },
  payCardTitle: { color: '#fff', fontSize: 14, marginBottom: 3, fontFamily: 'PlusJakartaSans_600SemiBold' },
  payDate: { color: colors.textMuted, fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium' },
  payRight: { alignItems: 'flex-end' },
  payAmount: { fontSize: 16, marginBottom: 4, fontFamily: 'PlusJakartaSans_700Bold' },
  payStatusBadge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  payStatusText: { fontSize: 10, fontFamily: 'PlusJakartaSans_600SemiBold' },
  paySignInBtnWrap: { borderRadius: 14, overflow: 'hidden', marginTop: 16 },
  paySignInBtn: { paddingHorizontal: 32, paddingVertical: 13 },
  paySignInText: { color: '#fff', fontFamily: 'PlusJakartaSans_700Bold' },
});
