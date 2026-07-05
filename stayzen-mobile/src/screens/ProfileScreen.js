import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, Alert, Image, Platform
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { signOut, updateProfile } from 'firebase/auth';
import { db, auth } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';

const menuItems = [
  { icon: 'calendar-outline', label: 'My Bookings', screen: 'Bookings', color: '#45A194' },
  { icon: 'heart-outline', label: 'Favorites', screen: 'Favorites', color: '#EF4444' },
  { icon: 'card-outline', label: 'Payments', screen: 'Payments', color: '#10B981' },
  { icon: 'chatbubbles-outline', label: 'Messages', screen: 'Chats', color: '#3B82F6' },
  { icon: 'people-outline', label: 'Roommate Matching', screen: 'RoommateMatching', color: '#F59E0B' },
  { icon: 'notifications-outline', label: 'Notifications', screen: 'Notifications', color: '#83C5BE' },
  { icon: 'help-circle-outline', label: 'Help Center', screen: 'Help', color: '#06B6D4' },
  { icon: 'information-circle-outline', label: 'About Us', screen: 'About', color: '#45A194' },
  { icon: 'document-text-outline', label: 'Terms & Privacy', screen: 'Terms', color: '#8B5CF6' },
];

export default function ProfileScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const [userData, setUserData] = useState(null);

  useEffect(() => {
    if (user) {
      getDoc(doc(db, 'users', user.uid)).then(d => {
        if (d.exists()) setUserData(d.data());
      });
    }
  }, [user]);

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      const confirmLogout = window.confirm('Are you sure you want to sign out?');
      if (confirmLogout) {
        logout();
      }
    } else {
      Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: logout },
      ]);
    }
  };

  if (!user) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.noAuthWrap}>
          <LinearGradient colors={['#45A194', '#003366']} style={styles.noAuthAvatar}>
            <Ionicons name="person" size={44} color="#fff" />
          </LinearGradient>
          <Text style={styles.noAuthTitle}>Sign In to StayZen</Text>
          <Text style={styles.noAuthSub}>Access bookings, chats, and more</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Auth')} style={styles.signInBtnWrap}>
            <LinearGradient colors={['#45A194', '#003366']} style={styles.signInBtn}>
              <Text style={styles.signInText}>Sign In / Register</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Profile Header */}
        <LinearGradient colors={['#45A194', '#003366']} style={[styles.profileHeader, { paddingTop: Math.max(insets.top, 16) + 20 }]}>
          <View style={styles.avatarWrap}>
            {user.photoURL ? (
              <Image source={{ uri: user.photoURL }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitial}>
                  {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </View>
          <Text style={styles.userName}>{user.displayName || 'StayZen User'}</Text>
          <Text style={styles.userEmail}>{user.email}</Text>
          <View style={styles.verifiedBadge}>
            <Ionicons name="checkmark-circle" size={14} color="#10B981" />
            <Text style={styles.verifiedText}>Verified Account</Text>
          </View>
        </LinearGradient>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          {[
            { label: 'Bookings', value: userData?.totalBookings || '0', icon: 'calendar' },
            { label: 'Reviews', value: userData?.totalReviews || '0', icon: 'star' },
            { label: 'Favorites', value: userData?.totalFavorites || '0', icon: 'heart' },
          ].map((s, i) => (
            <View key={i} style={styles.statItem}>
              <Ionicons name={s.icon} size={20} color="#45A194" />
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Menu */}
        <View style={styles.menuSection}>
          <Text style={styles.menuSectionTitle}>Quick Access</Text>
          {menuItems.map((item, i) => (
            <TouchableOpacity
              key={i}
              style={styles.menuItem}
              onPress={() => navigation.navigate(item.screen)}
            >
              <View style={[styles.menuIcon, { backgroundColor: `${item.color}20` }]}>
                <Ionicons name={item.icon} size={20} color={item.color} />
              </View>
              <Text style={styles.menuLabel}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout */}
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtnWrap}>
          <View style={styles.logoutBtn}>
            <Ionicons name="log-out-outline" size={20} color="#EF4444" />
            <Text style={styles.logoutText}>Sign Out</Text>
          </View>
        </TouchableOpacity>

        <Text style={styles.version}>StayZen v1.0.0</Text>
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: 100 },
  profileHeader: {
    paddingBottom: 28, alignItems: 'center',
    paddingHorizontal: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28,
  },
  avatarWrap: { marginBottom: 12 },
  avatar: { width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: 'rgba(255,255,255,0.4)' },
  avatarPlaceholder: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 3, borderColor: 'rgba(255,255,255,0.4)',
  },
  avatarInitial: { color: '#fff', fontSize: 32, fontFamily: 'PlusJakartaSans_700Bold' },
  userName: { color: '#fff', fontSize: 22, marginBottom: 4, fontFamily: 'PlusJakartaSans_700Bold' },
  userEmail: { color: 'rgba(255,255,255,0.7)', fontSize: 13, marginBottom: 10, fontFamily: 'PlusJakartaSans_500Medium' },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(16,185,129,0.15)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  verifiedText: { color: '#10B981', fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold' },
  statsRow: {
    flexDirection: 'row', marginHorizontal: 20, marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 18,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
  },
  statItem: { flex: 1, alignItems: 'center', paddingVertical: 16 },
  statValue: { color: '#fff', fontSize: 20, marginTop: 6, fontFamily: 'PlusJakartaSans_700Bold' },
  statLabel: { color: colors.textMuted, fontSize: 11, marginTop: 2, fontFamily: 'PlusJakartaSans_500Medium' },
  menuSection: { margin: 20 },
  menuSectionTitle: { color: colors.textSecondary, fontSize: 12, letterSpacing: 1, marginBottom: 12, textTransform: 'uppercase', fontFamily: 'PlusJakartaSans_600SemiBold' },
  menuItem: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14,
    padding: 14, marginBottom: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
  },
  menuIcon: { width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  menuLabel: { flex: 1, color: '#fff', fontSize: 14, fontFamily: 'PlusJakartaSans_500Medium' },
  logoutBtnWrap: { marginHorizontal: 20, marginTop: 4 },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(239,68,68,0.08)', borderRadius: 14,
    padding: 16, borderWidth: 1, borderColor: 'rgba(239,68,68,0.2)', gap: 8,
  },
  logoutText: { color: '#EF4444', fontSize: 15, fontFamily: 'PlusJakartaSans_600SemiBold' },
  version: { textAlign: 'center', color: colors.textMuted, fontSize: 11, marginTop: 20, fontFamily: 'PlusJakartaSans_500Medium' },
  noAuthWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  noAuthAvatar: { width: 100, height: 100, borderRadius: 50, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  noAuthTitle: { color: '#fff', fontSize: 22, marginBottom: 8, fontFamily: 'PlusJakartaSans_700Bold' },
  noAuthSub: { color: colors.textSecondary, marginBottom: 28, textAlign: 'center', fontFamily: 'PlusJakartaSans_500Medium' },
  signInBtnWrap: { borderRadius: 14, overflow: 'hidden' },
  signInBtn: { paddingHorizontal: 36, paddingVertical: 14 },
  signInText: { color: '#fff', fontSize: 15, fontFamily: 'PlusJakartaSans_700Bold' },
});
