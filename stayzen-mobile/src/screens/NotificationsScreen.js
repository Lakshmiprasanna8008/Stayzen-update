import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, ActivityIndicator, Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { collection, query, where, onSnapshot, doc, updateDoc, writeBatch, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';

export default function NotificationsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setNotifications(getDemoNotifications());
      setLoading(false);
      return;
    }

    const q = query(collection(db, 'notifications'), where('userId', '==', user.uid));
    const unsub = onSnapshot(q, snap => {
      let data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      
      // Fallback to demo notifications if Firestore has none
      if (data.length === 0) {
        data = getDemoNotifications();
      } else {
        data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      }
      setNotifications(data);
      setLoading(false);
    }, err => {
      console.log('Notification fetch error:', err);
      setNotifications(getDemoNotifications());
      setLoading(false);
    });

    return unsub;
  }, [user]);

  const markRead = async (id) => {
    // If it's a demo notification or not logged in, update local state
    if (['1', '2', '3', '4'].includes(id) || !user) {
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
      return;
    }
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (e) {
      console.log('Error marking notification read:', e);
    }
  };

  const markAllRead = async () => {
    const unread = notifications.filter(n => !n.read);
    if (unread.length === 0) return;

    // Update local state first for instant feedback
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));

    if (!user) return;

    try {
      const q = query(collection(db, 'notifications'), where('userId', '==', user.uid), where('read', '==', false));
      const snap = await getDocs(q);
      const batch = writeBatch(db);
      snap.docs.forEach(d => {
        batch.update(d.ref, { read: true });
      });
      await batch.commit();
    } catch (e) {
      console.log('Error marking all notifications read:', e);
    }
  };

  const getDemoNotifications = () => [
    {
      id: '1',
      type: 'booking',
      title: 'Booking Confirmed',
      body: 'Your stay at SmartStay Executive PG has been successfully confirmed. Move-in date is scheduled for June 1st.',
      createdAt: { toDate: () => new Date(Date.now() - 2 * 60 * 60 * 1000) }, // 2 hours ago
      read: false
    },
    {
      id: '2',
      type: 'payment',
      title: 'Payment Received',
      body: 'Thank you! We received your payment of ₹9,500. Your receipt #SZ-2026-948 is ready for download.',
      createdAt: { toDate: () => new Date(Date.now() - 24 * 60 * 60 * 1000) }, // 1 day ago
      read: false
    },
    {
      id: '3',
      type: 'message',
      title: 'New Message from Owner',
      body: 'Hi Yashwanth, please upload your Aadhaar card copy to complete your online registration.',
      createdAt: { toDate: () => new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) }, // 2 days ago
      read: true
    },
    {
      id: '4',
      type: 'alert',
      title: 'Maintenance Advisory',
      body: 'High-speed Wi-Fi router upgrade will take place on Saturday, 10:00 AM to 12:00 PM. Expect temporary downtime.',
      createdAt: { toDate: () => new Date(Date.now() - 4 * 24 * 60 * 60 * 1000) }, // 4 days ago
      read: true
    }
  ];

  const notifIcons = {
    booking: { icon: 'calendar-outline', color: '#45A194' },
    payment: { icon: 'card-outline', color: '#10B981' },
    message: { icon: 'chatbubble-ellipses-outline', color: '#3B82F6' },
    alert: { icon: 'alert-circle-outline', color: '#F59E0B' },
    system: { icon: 'information-circle-outline', color: '#8B5CF6' },
  };

  const getRelativeTime = (createdAt) => {
    if (!createdAt) return 'Just now';
    let date;
    if (typeof createdAt.toDate === 'function') {
      date = createdAt.toDate();
    } else {
      date = new Date(createdAt);
    }
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={colors.surface} />
      
      {/* Header Section */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 10 }]}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity 
            style={styles.backButton} 
            onPress={() => navigation.goBack()}
            activeOpacity={0.8}
          >
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>Notifications</Text>
            {unreadCount > 0 && (
              <View style={styles.badgeContainer}>
                <Text style={styles.badgeText}>{unreadCount} New</Text>
              </View>
            )}
          </View>
          {unreadCount > 0 ? (
            <TouchableOpacity 
              style={styles.markAllButton} 
              onPress={markAllRead}
              activeOpacity={0.8}
            >
              <Text style={styles.markAllText}>Mark all read</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ width: 80 }} /> // Spacer to balance header
          )}
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Fetching updates...</Text>
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="notifications-off-outline" size={44} color="rgba(255,255,255,0.2)" />
          </View>
          <Text style={styles.emptyTitle}>All Caught Up!</Text>
          <Text style={styles.emptyText}>You don't have any notifications right now.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {notifications.map(n => {
            const ni = notifIcons[n.type] || notifIcons.system;
            return (
              <TouchableOpacity
                key={n.id}
                style={[styles.notifCard, !n.read && styles.notifCardUnread]}
                onPress={() => markRead(n.id)}
                activeOpacity={0.8}
              >
                <View style={[styles.notifIcon, { backgroundColor: `${ni.color}15`, borderColor: `${ni.color}30` }]}>
                  <Ionicons name={ni.icon} size={20} color={ni.color} />
                </View>
                
                <View style={styles.notifInfo}>
                  <Text style={[styles.notifTitle, !n.read && styles.notifTitleUnread]}>{n.title || 'Notification'}</Text>
                  <Text style={styles.notifBody} numberOfLines={3}>{n.body || n.message || ''}</Text>
                  <Text style={styles.notifTime}>{getRelativeTime(n.createdAt)}</Text>
                </View>
                
                {!n.read && <View style={styles.unreadDot} />}
              </TouchableOpacity>
            );
          })}
          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: colors.background 
  },
  header: { 
    paddingHorizontal: 16, 
    paddingBottom: 14,
    backgroundColor: colors.surface,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 48,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: { 
    fontSize: 18, 
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: '#fff',
    letterSpacing: -0.5,
  },
  badgeContainer: {
    backgroundColor: 'rgba(69, 161, 148, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(69, 161, 148, 0.3)',
  },
  badgeText: {
    color: colors.primaryLight,
    fontSize: 10,
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  markAllButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  markAllText: {
    color: colors.primaryLight,
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
  loadingWrap: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  loadingText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_500Medium',
    marginTop: 12,
  },
  emptyWrap: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center', 
    padding: 32 
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.02)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 20,
  },
  emptyTitle: { 
    color: '#fff', 
    fontSize: 18, 
    fontFamily: 'PlusJakartaSans_700Bold',
    marginBottom: 8 
  },
  emptyText: { 
    color: colors.textSecondary, 
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_500Medium',
    textAlign: 'center',
    lineHeight: 18,
  },
  list: { 
    padding: 16 
  },
  notifCard: {
    flexDirection: 'row', 
    alignItems: 'flex-start',
    backgroundColor: colors.card, 
    borderRadius: 20,
    padding: 16, 
    marginBottom: 12,
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.03)',
  },
  notifCardUnread: {
    backgroundColor: 'rgba(69, 161, 148, 0.04)',
    borderColor: 'rgba(69, 161, 148, 0.12)',
  },
  notifIcon: { 
    width: 42, 
    height: 42, 
    borderRadius: 12, 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginRight: 14,
    borderWidth: 1,
  },
  notifInfo: { 
    flex: 1 
  },
  notifTitle: { 
    color: 'rgba(255, 255, 255, 0.7)', 
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 14, 
    marginBottom: 4 
  },
  notifTitleUnread: {
    color: '#fff',
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  notifBody: { 
    color: colors.textSecondary, 
    fontSize: 13, 
    fontFamily: 'PlusJakartaSans_500Medium',
    lineHeight: 19, 
    marginBottom: 8 
  },
  notifTime: { 
    color: colors.textMuted, 
    fontSize: 11,
    fontFamily: 'PlusJakartaSans_500Medium',
  },
  unreadDot: { 
    width: 8, 
    height: 8, 
    borderRadius: 4, 
    backgroundColor: colors.primary, 
    marginLeft: 12,
    marginTop: 6 
  },
});
