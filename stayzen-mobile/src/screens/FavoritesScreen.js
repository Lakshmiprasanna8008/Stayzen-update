import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  StatusBar, ActivityIndicator
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { collection, query, where, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';

export default function FavoritesScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    const q = collection(db, 'users', user.uid, 'favorites');
    const unsub = onSnapshot(q, snap => {
      setFavorites(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return unsub;
  }, [user]);

  const removeFav = async (id) => {
    await deleteDoc(doc(db, 'users', user.uid, 'favorites', id));
  };

  if (!user) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <StatusBar barStyle="light-content" />
        <Ionicons name="heart-outline" size={56} color={colors.textMuted} />
        <Text style={styles.emptyTitle}>Sign in to see favorites</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Auth')} style={styles.signInBtnWrap}>
          <LinearGradient colors={['#45A194', '#003366']} style={styles.signInBtn}>
            <Text style={styles.signInText}>Sign In</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#0F0F1A', '#1A1A2E']} style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <Text style={styles.headerTitle}>Favorites</Text>
        <Text style={styles.headerSub}>{favorites.length} saved properties</Text>
      </LinearGradient>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : favorites.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Ionicons name="heart-outline" size={56} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>No favorites yet</Text>
          <Text style={styles.emptyText}>Save properties you like while exploring</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Explore')} style={styles.signInBtnWrap}>
            <LinearGradient colors={['#45A194', '#003366']} style={styles.signInBtn}>
              <Text style={styles.signInText}>Explore Properties</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={favorites}
          keyExtractor={i => i.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate('PropertyDetails', { property: item })}
            >
              <LinearGradient colors={['#45A19430', '#00336610']} style={styles.cardImagePlaceholder}>
                <Ionicons name="home" size={28} color="#45A194" />
              </LinearGradient>
              <View style={styles.cardInfo}>
                <Text style={styles.cardName} numberOfLines={1}>{item.name || 'PG Stay'}</Text>
                <View style={styles.locationRow}>
                  <Ionicons name="location-outline" size={12} color={colors.textMuted} />
                  <Text style={styles.locationText}>{item.city || 'Hyderabad'}</Text>
                </View>
                <Text style={styles.cardRent}>₹{(item.rent || 0).toLocaleString()}/mo</Text>
              </View>
              <TouchableOpacity onPress={() => removeFav(item.id)} style={styles.favBtn}>
                <Ionicons name="heart" size={22} color="#EF4444" />
              </TouchableOpacity>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 20, paddingBottom: 14 },
  headerTitle: { fontSize: 24, color: '#fff', fontFamily: 'PlusJakartaSans_800ExtraBold' },
  headerSub: { color: colors.textSecondary, fontSize: 13, marginTop: 2, fontFamily: 'PlusJakartaSans_500Medium' },
  loadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyTitle: { color: '#fff', fontSize: 18, marginTop: 16, marginBottom: 8, fontFamily: 'PlusJakartaSans_700Bold' },
  emptyText: { color: colors.textSecondary, textAlign: 'center', marginBottom: 24, fontFamily: 'PlusJakartaSans_500Medium' },
  list: { padding: 16, paddingBottom: 100 },
  card: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 16,
    padding: 14, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
  },
  cardImagePlaceholder: {
    width: 60, height: 60, borderRadius: 14,
    justifyContent: 'center', alignItems: 'center', marginRight: 14,
  },
  cardInfo: { flex: 1 },
  cardName: { color: '#fff', fontSize: 15, marginBottom: 4, fontFamily: 'PlusJakartaSans_600SemiBold' },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginBottom: 4 },
  locationText: { color: colors.textMuted, fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium' },
  cardRent: { color: colors.primaryLight, fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold' },
  favBtn: { padding: 8 },
  signInBtnWrap: { borderRadius: 14, overflow: 'hidden', marginTop: 8 },
  signInBtn: { paddingHorizontal: 28, paddingVertical: 13 },
  signInText: { color: '#fff', fontFamily: 'PlusJakartaSans_700Bold' },
});
