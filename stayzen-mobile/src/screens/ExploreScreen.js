import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  FlatList, ActivityIndicator, StatusBar, Image, Dimensions, Platform, Modal, Alert
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { collection, getDocs, query, where, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { colors } from '../theme/colors';

const { width } = Dimensions.get('window');

const PROPERTY_TYPES = ['All', 'PG', 'Flat', 'Hostel', 'Coliving'];
const CITIES = ['All', 'Hyderabad', 'Bangalore', 'Mumbai', 'Delhi', 'Pune'];

const CATEGORY_ICONS = {
  'All': 'grid-outline',
  'PG': 'business-outline',
  'Flat': 'home-outline',
  'Hostel': 'bed-outline',
  'Coliving': 'people-outline'
};

const AMENITY_ICONS = {
  'WiFi': 'wifi-outline',
  'AC': 'snow-outline',
  'Food': 'restaurant-outline',
  'Gym': 'barbell-outline',
  'Parking': 'car-outline',
  'Kitchen': 'restaurant-outline'
};

export default function ExploreScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [allProperties, setAllProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState('All');
  const [selectedCity, setSelectedCity] = useState('All');
  const [favorites, setFavorites] = useState({});
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    fetchAllProperties();
  }, []);

  const fetchAllProperties = async (isRefreshed = false) => {
    if (isRefreshed) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      let q = collection(db, 'properties');
      const constraints = [where('isActive', '==', true), limit(50)];
      const snap = await getDocs(query(q, ...constraints));
      let data = snap.docs.map(d => ({ id: d.id, ...d.data() }));

      const demoList = getDemoProperties();
      const dbNames = new Set(data.map(p => p.name?.toLowerCase()));
      const uniqueDemo = demoList.filter(p => !dbNames.has(p.name?.toLowerCase()));
      
      setAllProperties([...data, ...uniqueDemo]);
    } catch (e) {
      console.log('Fetch error:', e);
      setAllProperties(getDemoProperties());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    fetchAllProperties(true);
  };

  const toggleFavorite = (id) => {
    setFavorites(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const getDemoProperties = () => [
    { 
      id: '1', 
      name: 'SmartStay Executive PG', 
      type: 'PG', 
      city: 'Hyderabad', 
      rent: 9500, 
      rating: 4.6, 
      images: ['https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=600&q=80'], 
      amenities: ['WiFi', 'AC', 'Food'] 
    },
    { 
      id: '2', 
      name: 'Indiranagar Premium Suites', 
      type: 'Coliving', 
      city: 'Bangalore', 
      rent: 14000, 
      rating: 4.8, 
      images: ['https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80'], 
      amenities: ['WiFi', 'Gym', 'AC'] 
    },
    { 
      id: '3', 
      name: 'Urban Space Hostel', 
      type: 'Hostel', 
      city: 'Bangalore', 
      rent: 7500, 
      rating: 4.3, 
      images: ['https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80'], 
      amenities: ['WiFi', 'Food'] 
    },
    { 
      id: '4', 
      name: 'Bandra Luxury Apartment', 
      type: 'Flat', 
      city: 'Mumbai', 
      rent: 28000, 
      rating: 4.9, 
      images: ['https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=600&q=80'], 
      amenities: ['WiFi', 'Kitchen', 'Parking'] 
    },
    { 
      id: '5', 
      name: 'South Ex Smart Coliving', 
      type: 'Coliving', 
      city: 'Delhi', 
      rent: 16500, 
      rating: 4.5, 
      images: ['https://images.unsplash.com/photo-1560185007-cde436f6a4d0?auto=format&fit=crop&w=600&q=80'], 
      amenities: ['WiFi', 'AC', 'Gym'] 
    },
    { 
      id: '6', 
      name: 'Koregaon Park Suites', 
      type: 'Flat', 
      city: 'Pune', 
      rent: 19000, 
      rating: 4.7, 
      images: ['https://images.unsplash.com/photo-1502672090437-048b7a216401?auto=format&fit=crop&w=600&q=80'], 
      amenities: ['WiFi', 'Parking', 'AC'] 
    }
  ];

  const filtered = allProperties.filter(p => {
    const matchesType = selectedType === 'All' || p.type?.toLowerCase() === selectedType.toLowerCase();
    const matchesCity = selectedCity === 'All' || p.city?.toLowerCase() === selectedCity.toLowerCase();
    const matchesSearch = !search || 
      p.name?.toLowerCase().includes(search.toLowerCase()) ||
      p.city?.toLowerCase().includes(search.toLowerCase()) ||
      p.address?.toLowerCase().includes(search.toLowerCase());
    return matchesType && matchesCity && matchesSearch;
  });

  const PropertyCard = ({ item }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => navigation.navigate('PropertyDetails', { property: item })}
      activeOpacity={0.9}
    >
      <View style={styles.cardImageWrap}>
        {item.images?.[0] ? (
          <Image source={{ uri: item.images[0] }} style={styles.cardImage} />
        ) : (
          <LinearGradient colors={['#45A194', '#003366']} style={styles.cardImagePlaceholder}>
            <Ionicons name="home-outline" size={36} color="rgba(255,255,255,0.6)" />
          </LinearGradient>
        )}
        
        {/* Transparent Overlays */}
        <LinearGradient 
          colors={['rgba(0,0,0,0.3)', 'transparent', 'rgba(0,0,0,0.55)']}
          style={StyleSheet.absoluteFill}
        />

        <View style={styles.cardTypeBadge}>
          <Text style={styles.cardTypeBadgeText}>{item.type || 'PG'}</Text>
        </View>

        <TouchableOpacity 
          style={styles.favoriteButton}
          onPress={() => toggleFavorite(item.id)}
          activeOpacity={0.7}
        >
          <Ionicons 
            name={favorites[item.id] ? "heart" : "heart-outline"} 
            size={18} 
            color={favorites[item.id] ? "#EF4444" : "#fff"} 
          />
        </TouchableOpacity>

        <View style={styles.ratingBadge}>
          <Ionicons name="star" size={11} color="#F59E0B" style={{ marginRight: 3 }} />
          <Text style={styles.ratingText}>{item.rating || '4.5'}</Text>
        </View>
      </View>

      <View style={styles.cardBody}>
        <Text style={styles.cardName} numberOfLines={1}>{item.name || 'PG Stay'}</Text>
        
        <View style={styles.cardLocation}>
          <Ionicons name="location-outline" size={14} color={colors.primary} style={{ marginRight: 4 }} />
          <Text style={styles.cardLocationText}>{item.city || 'Hyderabad'}</Text>
        </View>
        
        <View style={styles.cardFooter}>
          <View>
            <Text style={styles.priceLabel}>Rent starts at</Text>
            <Text style={styles.cardRent}>₹{(item.rent || item.price || 0).toLocaleString()}<Text style={styles.perMonth}>/mo</Text></Text>
          </View>
          <View style={styles.amenitiesRow}>
            {(item.amenities || []).slice(0, 3).map((a, i) => (
              <View key={i} style={styles.amenityChip}>
                {AMENITY_ICONS[a] && (
                  <Ionicons name={AMENITY_ICONS[a]} size={10} color={colors.primary} style={{ marginRight: 3 }} />
                )}
                <Text style={styles.amenityText}>{a}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      {/* Header Section */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 10 }]}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerLeftBlock}>
            <TouchableOpacity 
              style={styles.menuButton} 
              activeOpacity={0.8}
              onPress={() => setMenuOpen(true)}
            >
              <Ionicons name="menu-outline" size={22} color="#1E293B" />
            </TouchableOpacity>
            <View style={styles.headerTextContainer}>
              <Text style={styles.headerGreeting}>Welcome to StayZen</Text>
              <Text style={styles.headerTitle}>Find Your <Text style={styles.headerAccent}>Perfect Stay</Text></Text>
            </View>
          </View>
          <TouchableOpacity 
            style={styles.notiButton} 
            activeOpacity={0.8}
            onPress={() => navigation.navigate('Notifications')}
          >
            <Ionicons name="notifications-outline" size={20} color="#1E293B" />
            {Object.keys(favorites).length > 0 && <View style={styles.notiBadge} />}
          </TouchableOpacity>
        </View>

        {/* Premium Search input */}
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={18} color="#64748B" style={{ marginRight: 10 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by PG name, area or city..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color="#64748B" />
            </TouchableOpacity>
          ) : (
            <Ionicons name="options-outline" size={18} color="#64748B" />
          )}
        </View>

        {/* Category horizontal list */}
        <FlatList
          data={PROPERTY_TYPES}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={i => i}
          style={styles.filterList}
          contentContainerStyle={{ paddingHorizontal: 20 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.filterChip,
                selectedType === item ? styles.filterChipActive : styles.filterChipInactive
              ]}
              onPress={() => setSelectedType(item)}
              activeOpacity={0.8}
            >
              {selectedType === item && (
                <LinearGradient 
                  colors={[colors.primary, colors.primaryDark]} 
                  style={StyleSheet.absoluteFill}
                  start={{x: 0, y: 0}}
                  end={{x: 1, y: 1}}
                />
              )}
              <Ionicons 
                name={CATEGORY_ICONS[item]} 
                size={13} 
                color={selectedType === item ? "#fff" : "rgba(255,255,255,0.5)"} 
                style={{ marginRight: 6, zIndex: 1 }} 
              />
              <Text 
                style={[
                  styles.filterChipText, 
                  selectedType === item && styles.filterChipTextActive
                ]}
              >
                {item}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* City Selector Filter */}
      <View style={styles.citySelectorContainer}>
        <FlatList
          data={CITIES}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={i => i}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 4 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => setSelectedCity(item)}
              style={[styles.cityChip, selectedCity === item && styles.cityChipActive]}
              activeOpacity={0.8}
            >
              <Text style={[styles.cityChipText, selectedCity === item && styles.cityChipTextActive]}>{item}</Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Main content area */}
      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Curating standard rooms...</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={i => i.id}
          numColumns={1}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => <PropertyCard item={item} />}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="home-outline" size={40} color="rgba(255,255,255,0.25)" />
              </View>
              <Text style={styles.emptyTitle}>No properties found</Text>
              <Text style={styles.emptySub}>We couldn't find any stays in this category. Try broadening your filter choice.</Text>
            </View>
          }
        />
      )}

      {/* Side Menu Drawer Modal */}
      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <TouchableOpacity 
          style={styles.drawerOverlay} 
          activeOpacity={1} 
          onPress={() => setMenuOpen(false)}
        >
          <TouchableOpacity 
            style={[styles.drawerContent, { paddingTop: Math.max(insets.top, 24) }]} 
            activeOpacity={1}
          >
            {/* Drawer Header */}
            <View style={styles.drawerHeader}>
              <LinearGradient colors={['#45A194', '#003366']} style={styles.drawerAvatar}>
                <Text style={styles.drawerAvatarText}>Y</Text>
              </LinearGradient>
              <View style={styles.drawerHeaderInfo}>
                <Text style={styles.drawerUserName}>Yashwanth</Text>
                <Text style={styles.drawerUserEmail}>user@stayzen.com</Text>
              </View>
            </View>

            <View style={styles.drawerDivider} />

            {/* Menu Items */}
            <FlatList
              style={styles.drawerItemsList}
              data={[
                { key: 'explore', label: 'Explore Stays', icon: 'compass-outline', action: () => setMenuOpen(false) },
                { key: 'bookings', label: 'My Bookings', icon: 'calendar-outline', action: () => { setMenuOpen(false); navigation.navigate('Main', { screen: 'Bookings' }); } },
                { key: 'chats', label: 'Chats & Messages', icon: 'chatbubbles-outline', action: () => { setMenuOpen(false); navigation.navigate('Main', { screen: 'Chats' }); } },
                { key: 'favorites', label: 'Saved Stays', icon: 'heart-outline', action: () => { setMenuOpen(false); navigation.navigate('Main', { screen: 'Favorites' }); } },
                { key: 'payments', label: 'Payments & Dues', icon: 'wallet-outline', action: () => { setMenuOpen(false); navigation.navigate('Payments'); } },
                { key: 'notifications', label: 'Notifications', icon: 'notifications-outline', action: () => { setMenuOpen(false); navigation.navigate('Notifications'); } },
                { key: 'help', label: 'Help & Support', icon: 'help-circle-outline', action: () => { setMenuOpen(false); Alert.alert("Help & Support", "Email us at support@stayzen.com\nCall Support: 1800-419-5888"); } }
              ]}
              keyExtractor={item => item.key}
              renderItem={({ item }) => (
                <TouchableOpacity 
                  style={styles.drawerItem}
                  onPress={item.action}
                >
                  <Ionicons name={item.icon} size={20} color="#45A194" style={styles.drawerIcon} />
                  <Text style={styles.drawerItemText}>{item.label}</Text>
                </TouchableOpacity>
              )}
            />

            <View style={styles.drawerDivider} />

            {/* Bottom Section */}
            <View style={styles.drawerBottom}>
              <TouchableOpacity 
                style={styles.logoutBtn}
                onPress={() => {
                  setMenuOpen(false);
                  Alert.alert("Logout", "Signed out successfully (Demo Mode)");
                }}
              >
                <Ionicons name="log-out-outline" size={18} color="#EF4444" style={styles.drawerIcon} />
                <Text style={styles.logoutText}>Logout</Text>
              </TouchableOpacity>
              <Text style={styles.versionText}>StayZen Mobile v1.4.0</Text>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#FFFFFF' 
  },
  header: { 
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    paddingHorizontal: 20,
  },
  headerLeftBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginRight: 12,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerGreeting: {
    fontSize: 12,
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  headerTitle: { 
    fontSize: 18, 
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: '#0F1622',
    letterSpacing: -0.5,
  },
  headerAccent: { 
    color: colors.primary 
  },
  notiButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    position: 'relative',
  },
  notiBadge: {
    position: 'absolute',
    top: 11,
    right: 12,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#EF4444',
  },
  searchWrap: {
    flexDirection: 'row', 
    alignItems: 'center',
    backgroundColor: '#F1F5F9', 
    borderRadius: 16,
    borderWidth: 1, 
    borderColor: '#E2E8F0',
    paddingHorizontal: 16, 
    height: 52, 
    marginBottom: 18,
    marginHorizontal: 20,
  },
  searchInput: { 
    flex: 1, 
    color: '#0F1622', 
    fontSize: 14,
    fontFamily: 'PlusJakartaSans_500Medium',
  },
  filterList: { 
    flexGrow: 0,
  },
  filterChip: {
    marginRight: 10, 
    borderRadius: 14,
    overflow: 'hidden',
    height: 36,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: { 
    borderWidth: 1,
    borderColor: colors.primary,
  },
  filterChipInactive: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipText: { 
    color: '#64748B', 
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_500Medium',
    zIndex: 1,
  },
  filterChipTextActive: { 
    color: '#fff', 
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  citySelectorContainer: {
    marginTop: 16,
    marginBottom: 6,
  },
  cityLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  citySelectorLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  cityChip: {
    marginRight: 10, 
    paddingHorizontal: 16, 
    paddingVertical: 8,
    borderRadius: 12, 
    backgroundColor: '#F1F5F9',
    borderWidth: 1, 
    borderColor: '#E2E8F0',
  },
  cityChipActive: { 
    backgroundColor: 'rgba(69, 161, 148, 0.15)', 
    borderColor: colors.primary 
  },
  cityChipText: { 
    color: '#64748B', 
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_500Medium',
  },
  cityChipTextActive: { 
    color: colors.primary, 
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  listContent: { 
    padding: 20, 
    paddingBottom: 120 
  },
  card: {
    backgroundColor: '#FFFFFF', 
    borderRadius: 24,
    marginBottom: 20, 
    borderWidth: 1, 
    borderColor: '#F1F5F9',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  cardImageWrap: { 
    height: 200, 
    position: 'relative' 
  },
  cardImage: { 
    width: '100%', 
    height: '100%' 
  },
  cardImagePlaceholder: { 
    width: '100%', 
    height: '100%', 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  cardTypeBadge: {
    position: 'absolute', 
    top: 14, 
    left: 14,
    backgroundColor: 'rgba(10, 37, 64, 0.85)', 
    borderRadius: 8,
    paddingHorizontal: 12, 
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  cardTypeBadgeText: { 
    color: '#fff', 
    fontSize: 11, 
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  favoriteButton: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  ratingBadge: {
    position: 'absolute', 
    bottom: 14, 
    right: 14,
    backgroundColor: 'rgba(15, 15, 26, 0.85)', 
    borderRadius: 8,
    paddingHorizontal: 10, 
    paddingVertical: 5, 
    flexDirection: 'row', 
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  ratingText: { 
    color: '#fff', 
    fontSize: 12, 
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  cardBody: { 
    padding: 16 
  },
  cardName: { 
    fontSize: 18, 
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: '#1E293B', 
    marginBottom: 6,
    letterSpacing: -0.2,
  },
  cardLocation: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginBottom: 14 
  },
  cardLocationText: { 
    color: '#64748B', 
    fontSize: 13, 
    fontFamily: 'PlusJakartaSans_500Medium',
  },
  cardFooter: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 14,
  },
  priceLabel: {
    fontSize: 10,
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
    fontFamily: 'PlusJakartaSans_500Medium',
  },
  cardRent: { 
    fontSize: 20, 
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.primary,
  },
  perMonth: { 
    fontSize: 12, 
    color: '#64748B', 
    fontFamily: 'PlusJakartaSans_500Medium',
  },
  amenitiesRow: { 
    flexDirection: 'row', 
    gap: 6 
  },
  amenityChip: {
    backgroundColor: 'rgba(69, 161, 148, 0.1)', 
    borderRadius: 8,
    paddingHorizontal: 8, 
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(69, 161, 148, 0.15)',
  },
  amenityText: { 
    color: colors.primary, 
    fontSize: 10,
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
  loadingWrap: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center',
  },
  loadingText: { 
    color: '#64748B', 
    marginTop: 12,
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_500Medium',
  },
  emptyWrap: { 
    alignItems: 'center', 
    paddingTop: 60,
    paddingHorizontal: 30,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 20,
  },
  emptyTitle: { 
    color: '#1E293B', 
    fontSize: 18, 
    fontFamily: 'PlusJakartaSans_700Bold',
    marginBottom: 8,
  },
  emptySub: { 
    color: '#64748B', 
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_500Medium',
    textAlign: 'center',
    lineHeight: 18,
  },
  drawerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  drawerContent: {
    width: 280,
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRightWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 16,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  drawerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  drawerAvatarText: {
    color: '#fff',
    fontSize: 20,
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  drawerHeaderInfo: {
    flex: 1,
  },
  drawerUserName: {
    color: '#1E293B',
    fontSize: 16,
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  drawerUserEmail: {
    color: '#64748B',
    fontSize: 12,
    fontFamily: 'PlusJakartaSans_500Medium',
    marginTop: 2,
  },
  drawerDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 20,
  },
  drawerItemsList: {
    flex: 1,
    paddingVertical: 12,
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  drawerIcon: {
    marginRight: 14,
  },
  drawerItemText: {
    color: '#334155',
    fontSize: 14,
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
  drawerBottom: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  logoutText: {
    color: '#EF4444',
    fontSize: 14,
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
  versionText: {
    color: '#94A3B8',
    fontSize: 11,
    fontFamily: 'PlusJakartaSans_500Medium',
  },
});
