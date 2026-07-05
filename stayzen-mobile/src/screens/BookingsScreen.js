import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, ActivityIndicator, Alert
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';
import { useFocusEffect } from '@react-navigation/native';
import { localBookings, updateLocalBookingStatus } from '../utils/localStore';

export default function BookingsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [tab, setTab] = useState('all');
  const [bookingsList, setBookingsList] = useState([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setBookingsList([...localBookings]);
      setLoading(false);
    }, [])
  );

  const handleCancelBooking = (bookingId) => {
    Alert.alert(
      'Cancel Booking Request',
      'Are you sure you want to cancel this booking request?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: () => {
            updateLocalBookingStatus(bookingId, 'cancelled');
            setBookingsList([...localBookings]);
            Alert.alert('Cancelled', 'Your booking request has been cancelled.');
          }
        }
      ]
    );
  };

  const tabs = [
    { key: 'all', label: 'All' },
    { key: 'active', label: 'Active' },
    { key: 'pending', label: 'Pending' },
    { key: 'confirmed', label: 'Confirmed' },
    { key: 'cancelled', label: 'Cancelled' },
  ];

  const filteredBookings = bookingsList.filter(b => {
    if (tab === 'all') return true;
    return b.status === tab;
  });

  const getStatusDetails = (status) => {
    switch (status) {
      case 'active':
        return { label: 'Active', bg: colors.successLight, text: colors.success, icon: 'checkmark-circle' };
      case 'pending':
        return { label: 'Pending', bg: colors.warningLight, text: colors.warning, icon: 'time' };
      case 'confirmed':
        return { label: 'Confirmed', bg: colors.infoLight, text: colors.info, icon: 'shield-checkmark' };
      case 'cancelled':
        return { label: 'Cancelled', bg: colors.errorLight, text: colors.error, icon: 'close-circle' };
      default:
        return { label: status, bg: 'rgba(255,255,255,0.05)', text: '#fff', icon: 'help-circle' };
    }
  };

  return (
    <View style={styles.bookingsContainer}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <LinearGradient colors={['#0F0F1A', '#1A1A2E']} style={[styles.bookingsHeader, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <Text style={styles.bookingsHeaderTitle}>Bookings</Text>
        <Text style={styles.bookingsHeaderSub}>Manage your property bookings</Text>
      </LinearGradient>

      {/* Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bookingsTabsScroll} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 11 }}>
        {tabs.map(t => {
          const isActive = tab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              style={[styles.bookingsTab, isActive && styles.bookingsTabActive]}
              onPress={() => setTab(t.key)}
              activeOpacity={0.8}
            >
              {isActive && (
                <LinearGradient
                  colors={['#45A194', '#003366']}
                  style={StyleSheet.absoluteFill}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                />
              )}
              <Text style={[styles.bookingsTabText, isActive && styles.bookingsTabTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <View style={styles.bookingsLoadingWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : filteredBookings.length === 0 ? (
        <View style={styles.bookingsEmptyWrap}>
          <Ionicons name="calendar-outline" size={56} color={colors.textMuted} />
          <Text style={styles.bookingsEmptyTitle}>No bookings found</Text>
          <Text style={styles.bookingsEmptyText}>
            {tab === 'all' ? "You haven't made any bookings yet." : `No bookings with status "${tab}"`}
          </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Explore')} style={styles.bookingsExploreBtnWrap}>
            <LinearGradient colors={['#45A194', '#003366']} style={styles.bookingsExploreBtn}>
              <Text style={styles.bookingsExploreBtnText}>Explore Properties</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.bookingsList}>
          {filteredBookings.map(item => {
            const status = getStatusDetails(item.status);
            return (
              <View key={item.id} style={styles.bookingsCard}>
                <View style={styles.bookingsCardTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bookingsPropertyName}>{item.propertyName}</Text>
                    <View style={styles.bookingsLocationRow}>
                      <Ionicons name="location-outline" size={12} color={colors.textMuted} />
                      <Text style={styles.bookingsLocationText}>{item.city}</Text>
                    </View>
                  </View>
                  <View style={[styles.bookingsStatusBadge, { backgroundColor: status.bg }]}>
                    <Ionicons name={status.icon} size={13} color={status.text} />
                    <Text style={[styles.bookingsStatusText, { color: status.text }]}>{status.label}</Text>
                  </View>
                </View>

                <View style={styles.bookingsDivider} />

                <View style={styles.bookingsCardDetails}>
                  <View style={styles.bookingsDetailItem}>
                    <Ionicons name="wallet-outline" size={14} color="#45A194" />
                    <Text style={styles.bookingsDetailLabel}>Rent</Text>
                    <Text style={styles.bookingsDetailValue}>₹{item.rent.toLocaleString()}</Text>
                  </View>
                  <View style={styles.bookingsDetailItem}>
                    <Ionicons name="time-outline" size={14} color="#45A194" />
                    <Text style={styles.bookingsDetailLabel}>Duration</Text>
                    <Text style={styles.bookingsDetailValue}>{item.duration}</Text>
                  </View>
                  <View style={styles.bookingsDetailItem}>
                    <Ionicons name="calendar-outline" size={14} color="#45A194" />
                    <Text style={styles.bookingsDetailLabel}>Check In</Text>
                    <Text style={styles.bookingsDetailValue}>{item.checkIn}</Text>
                  </View>
                </View>

                {item.status === 'pending' && (
                  <>
                    <View style={styles.bookingsDivider} />
                    <TouchableOpacity
                      style={styles.bookingsCancelBtn}
                      onPress={() => handleCancelBooking(item.id)}
                    >
                      <Ionicons name="close-circle-outline" size={15} color={colors.error} />
                      <Text style={styles.bookingsCancelBtnText}>Cancel Booking Request</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bookingsContainer: { flex: 1, backgroundColor: colors.background },
  bookingsHeader: { paddingHorizontal: 20, paddingBottom: 14 },
  bookingsHeaderTitle: { fontSize: 24, color: '#fff', fontFamily: 'PlusJakartaSans_800ExtraBold' },
  bookingsHeaderSub: { color: colors.textSecondary, fontSize: 13, marginTop: 2, fontFamily: 'PlusJakartaSans_500Medium' },
  bookingsTabsScroll: { 
    height: 60, 
    flexGrow: 0, 
    marginTop: 8, 
    marginBottom: 8, 
  },
  bookingsTab: {
    marginRight: 8,
    borderRadius: 19,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    height: 38,
    paddingHorizontal: 18,
    minWidth: 70,
  },
  bookingsTabActive: {
    borderColor: '#45A194',
  },
  bookingsTabText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_500Medium',
    zIndex: 1,
  },
  bookingsTabTextActive: {
    color: '#fff',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    zIndex: 1,
  },
  bookingsLoadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  bookingsEmptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  bookingsEmptyTitle: { color: '#fff', fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold', marginTop: 16 },
  bookingsEmptyText: { color: colors.textSecondary, marginTop: 8, marginBottom: 24, fontFamily: 'PlusJakartaSans_500Medium' },
  bookingsExploreBtnWrap: { borderRadius: 14, overflow: 'hidden' },
  bookingsExploreBtn: { paddingHorizontal: 28, paddingVertical: 13 },
  bookingsExploreBtnText: { color: '#fff', fontFamily: 'PlusJakartaSans_700Bold' },
  bookingsList: { paddingHorizontal: 16, paddingTop: 24, paddingBottom: 100 },
  bookingsCard: {
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 18,
    marginBottom: 14, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
  },
  bookingsCardTopRow: { flexDirection: 'row', alignItems: 'flex-start' },
  bookingsPropertyName: { fontSize: 16, color: '#fff', marginBottom: 4, fontFamily: 'PlusJakartaSans_700Bold' },
  bookingsLocationRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  bookingsLocationText: { color: colors.textMuted, fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium' },
  bookingsStatusBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5,
  },
  bookingsStatusText: { fontSize: 11, fontFamily: 'PlusJakartaSans_600SemiBold' },
  bookingsDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.06)', marginVertical: 12 },
  bookingsCardDetails: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12 },
  bookingsDetailItem: { alignItems: 'center' },
  bookingsDetailLabel: { color: colors.textMuted, fontSize: 10, marginTop: 4, marginBottom: 2, fontFamily: 'PlusJakartaSans_500Medium' },
  bookingsDetailValue: { color: '#fff', fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold' },
  bookingsCancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.15)',
    gap: 6,
  },
  bookingsCancelBtnText: {
    color: colors.error,
    fontSize: 12,
    fontFamily: 'PlusJakartaSans_700Bold',
  },
});
