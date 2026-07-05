import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image, TouchableOpacity,
  FlatList, Dimensions, StatusBar, Linking, Alert
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { doc, setDoc, deleteDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { colors } from '../theme/colors';
import { ActivityIndicator } from 'react-native';
import { addLocalBooking } from '../utils/localStore';

const { width } = Dimensions.get('window');

export default function PropertyDetailsScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { property } = route.params;
  const { user } = useAuth();
  const [isFav, setIsFav] = useState(false);
  const [activeImg, setActiveImg] = useState(0);
  const [bookingLoading, setBookingLoading] = useState(false);
  const scrollRef = useRef();

  const handleBookNow = async () => {
    if (!user) {
      return Alert.alert('Sign In Required', 'Please sign in to book a property', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => navigation.navigate('Auth') }
      ]);
    }

    Alert.alert(
      'Book Property',
      `Are you sure you want to request booking for ${property.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm Booking',
          onPress: async () => {
            try {
              setBookingLoading(true);
              const bookingData = {
                id: 'b_' + Date.now(),
                propertyId: property.id,
                propertyName: property.name,
                city: property.city || property.location || 'Mumbai',
                rent: property.rent || property.price || 0,
                duration: '6 months',
                checkIn: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
                status: 'pending',
              };

              addLocalBooking(bookingData);

              Alert.alert(
                'Success 🎉',
                `Booking request sent successfully for ${property.name}!`,
                [
                  {
                    text: 'View Bookings',
                    onPress: () => {
                      navigation.navigate('Bookings');
                    }
                  }
                ]
              );
            } catch (error) {
              console.error('Booking error: ', error);
              Alert.alert('Booking Failed', 'Something went wrong. Please try again.');
            } finally {
              setBookingLoading(false);
            }
          }
        }
      ]
    );
  };

  const toggleFav = async () => {
    if (!user) return Alert.alert('Sign In', 'Please sign in to save favorites');
    const ref = doc(db, 'users', user.uid, 'favorites', property.id);
    if (isFav) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, { propertyId: property.id, savedAt: serverTimestamp(), ...property });
    }
    setIsFav(!isFav);
  };

  const handleCall = () => {
    if (property.phone) Linking.openURL(`tel:${property.phone}`);
  };

  const images = property.images?.length > 0
    ? property.images
    : ['placeholder'];

  const amenityIcons = {
    'WiFi': 'wifi-outline', 'AC': 'snow-outline', 'Food': 'fast-food-outline',
    'Gym': 'barbell-outline', 'Parking': 'car-outline', 'Laundry': 'shirt-outline',
    'Security': 'shield-checkmark-outline', 'TV': 'tv-outline',
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Back Button Floating */}
      <TouchableOpacity style={[styles.backBtn, { top: Math.max(insets.top, 16) + 10 }]} onPress={() => navigation.goBack()}>
        <BlurBackground />
        <Ionicons name="arrow-back" size={20} color="#fff" />
      </TouchableOpacity>

      <TouchableOpacity style={[styles.favBtn, { top: Math.max(insets.top, 16) + 10 }]} onPress={toggleFav}>
        <BlurBackground />
        <Ionicons name={isFav ? 'heart' : 'heart-outline'} size={20} color={isFav ? '#EF4444' : '#fff'} />
      </TouchableOpacity>

      <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
        {/* Image Gallery */}
        <View style={styles.galleryWrap}>
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={e => setActiveImg(Math.round(e.nativeEvent.contentOffset.x / width))}
            scrollEventThrottle={16}
          >
            {images.map((img, i) => (
              <View key={i} style={{ width }}>
                {img === 'placeholder' ? (
                  <LinearGradient colors={['#45A194', '#003366']} style={styles.imagePlaceholder}>
                    <Ionicons name="home" size={60} color="rgba(255,255,255,0.4)" />
                  </LinearGradient>
                ) : (
                  <Image source={{ uri: img }} style={styles.galleryImage} />
                )}
              </View>
            ))}
          </ScrollView>
          <LinearGradient colors={['transparent', 'rgba(15,15,26,1)']} style={styles.imageOverlay} />

          {/* Image Dots */}
          {images.length > 1 && (
            <View style={styles.dotsRow}>
              {images.map((_, i) => (
                <View key={i} style={[styles.dot, i === activeImg && styles.dotActive]} />
              ))}
            </View>
          )}
        </View>

        {/* Content */}
        <View style={styles.content}>
          {/* Header */}
          <View style={styles.propHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.propName}>{property.name || 'PG Stay'}</Text>
              <View style={styles.locationRow}>
                <Ionicons name="location-outline" size={14} color={colors.primary} />
                <Text style={styles.locationText}>
                  {property.address || property.city || 'Hyderabad'}
                </Text>
              </View>
            </View>
            <View style={styles.ratingBox}>
              <Ionicons name="star" size={14} color="#F59E0B" />
              <Text style={styles.ratingNum}>{property.rating || '4.5'}</Text>
            </View>
          </View>

          {/* Type & Price Row */}
          <View style={styles.priceRow}>
            <View style={styles.typeBadge}>
              <Text style={styles.typeText}>{property.type || 'PG'}</Text>
            </View>
            <Text style={styles.price}>₹{(property.rent || property.price || 0).toLocaleString()}<Text style={styles.perMo}>/month</Text></Text>
          </View>

          {/* Amenities */}
          <Text style={styles.sectionTitle}>Amenities</Text>
          <View style={styles.amenitiesGrid}>
            {(property.amenities || ['WiFi', 'Food', 'AC', 'Security']).map((a, i) => (
              <View key={i} style={styles.amenityItem}>
                <LinearGradient colors={['rgba(69, 161, 148,0.15)', 'rgba(69, 161, 148,0.05)']} style={styles.amenityIcon}>
                  <Ionicons name={amenityIcons[a] || 'checkmark-circle-outline'} size={22} color="#45A194" />
                </LinearGradient>
                <Text style={styles.amenityLabel}>{a}</Text>
              </View>
            ))}
          </View>

          {/* Description */}
          {property.description && (
            <>
              <Text style={styles.sectionTitle}>About this Property</Text>
              <Text style={styles.description}>{property.description}</Text>
            </>
          )}

          {/* Rules */}
          {property.rules && (
            <>
              <Text style={styles.sectionTitle}>House Rules</Text>
              <Text style={styles.description}>{property.rules}</Text>
            </>
          )}

          {/* Owner Card */}
          <View style={styles.ownerCard}>
            <View style={styles.ownerAvatar}>
              <Ionicons name="person" size={22} color="#45A194" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.ownerName}>{property.ownerName || 'Property Owner'}</Text>
              <Text style={styles.ownerLabel}>Owner</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity style={styles.callBtn} onPress={handleCall}>
                <LinearGradient colors={['#10B981', '#059669']} style={styles.callBtnGrad}>
                  <Ionicons name="call-outline" size={16} color="#fff" />
                  <Text style={styles.callText}>Call</Text>
                </LinearGradient>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.chatBtn} 
                onPress={() => {
                  navigation.navigate('ChatRoom', { chatId: 'c1', chatName: property.ownerName || 'Ramesh Kumar' });
                }}
              >
                <LinearGradient colors={['#45A194', '#003366']} style={styles.chatBtnGrad}>
                  <Ionicons name="chatbox-ellipses-outline" size={16} color="#fff" />
                  <Text style={styles.callText}>Chat</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>

          <View style={{ height: 120 }} />
        </View>
      </ScrollView>

      {/* Book Button */}
      <View style={styles.bottomBar}>
        <View>
          <Text style={styles.bottomRent}>₹{(property.rent || property.price || 0).toLocaleString()}</Text>
          <Text style={styles.bottomPerMo}>per month</Text>
        </View>
        <TouchableOpacity
          onPress={handleBookNow}
          style={styles.bookBtnWrap}
          disabled={bookingLoading}
        >
          <LinearGradient colors={['#45A194', '#003366']} style={styles.bookBtn}>
            {bookingLoading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.bookText}>Book Now</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const BlurBackground = () => (
  <View style={StyleSheet.absoluteFill}>
    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20 }} />
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  backBtn: {
    position: 'absolute', left: 16, zIndex: 10,
    width: 40, height: 40, borderRadius: 20,
    justifyContent: 'center', alignItems: 'center',
  },
  favBtn: {
    position: 'absolute', right: 16, zIndex: 10,
    width: 40, height: 40, borderRadius: 20,
    justifyContent: 'center', alignItems: 'center',
  },
  galleryWrap: { height: 280, position: 'relative' },
  galleryImage: { width, height: 280 },
  imagePlaceholder: { width, height: 280, justifyContent: 'center', alignItems: 'center' },
  imageOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 80 },
  dotsRow: { position: 'absolute', bottom: 12, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)' },
  dotActive: { backgroundColor: '#fff', width: 16 },
  content: { padding: 20, marginTop: -10 },
  propHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  propName: { fontSize: 22, color: '#fff', marginBottom: 4, fontFamily: 'PlusJakartaSans_700Bold' },
  locationRow: { flexDirection: 'row', alignItems: 'center' },
  locationText: { color: colors.textSecondary, fontSize: 13, marginLeft: 4, fontFamily: 'PlusJakartaSans_500Medium' },
  ratingBox: {
    backgroundColor: 'rgba(245,158,11,0.15)', borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 6,
    flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  ratingNum: { color: '#F59E0B', fontSize: 14, fontFamily: 'PlusJakartaSans_700Bold' },
  priceRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  typeBadge: {
    backgroundColor: 'rgba(69, 161, 148,0.15)', borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 5, marginRight: 12,
    borderWidth: 1, borderColor: 'rgba(69, 161, 148,0.2)',
  },
  typeText: { color: colors.primaryLight, fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold' },
  price: { fontSize: 24, color: colors.primaryLight, fontFamily: 'PlusJakartaSans_700Bold' },
  perMo: { fontSize: 13, color: colors.textSecondary, fontFamily: 'PlusJakartaSans_500Medium' },
  sectionTitle: { fontSize: 16, color: '#fff', marginBottom: 14, marginTop: 4, fontFamily: 'PlusJakartaSans_700Bold' },
  amenitiesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
  amenityItem: { alignItems: 'center', width: (width - 80) / 4 },
  amenityIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
  amenityLabel: { color: colors.textSecondary, fontSize: 11, textAlign: 'center', fontFamily: 'PlusJakartaSans_500Medium' },
  description: { color: colors.textSecondary, fontSize: 14, lineHeight: 22, marginBottom: 20, fontFamily: 'PlusJakartaSans_500Medium' },
  ownerCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16,
    padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', marginTop: 8,
  },
  ownerAvatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(69, 161, 148,0.15)', justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  ownerName: { color: '#fff', fontSize: 14, fontFamily: 'PlusJakartaSans_600SemiBold' },
  ownerLabel: { color: colors.textMuted, fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium' },
  callBtn: { overflow: 'hidden', borderRadius: 10 },
  callBtnGrad: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 6 },
  callText: { color: '#fff', fontSize: 13, fontFamily: 'PlusJakartaSans_600SemiBold' },
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.surface, paddingHorizontal: 20, paddingVertical: 16,
    paddingBottom: 28, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)',
  },
  bottomRent: { fontSize: 20, color: '#fff', fontFamily: 'PlusJakartaSans_700Bold' },
  bottomPerMo: { color: colors.textMuted, fontSize: 12, fontFamily: 'PlusJakartaSans_500Medium' },
  bookBtnWrap: { overflow: 'hidden', borderRadius: 14 },
  bookBtn: { paddingHorizontal: 32, paddingVertical: 14 },
  bookText: { color: '#fff', fontSize: 15, fontFamily: 'PlusJakartaSans_700Bold' },
});
