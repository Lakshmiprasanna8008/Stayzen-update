import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  StatusBar, ActivityIndicator
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';
import { useFocusEffect } from '@react-navigation/native';
import { localChats } from '../utils/localStore';

export default function ChatsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [chatsList, setChatsList] = useState([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setChatsList([...localChats]);
      setLoading(false);
    }, [])
  );

  return (
    <View style={styles.chatsContainer}>
      <StatusBar barStyle="light-content" />

      <LinearGradient colors={['#0F0F1A', '#1A1A2E']} style={[styles.chatsHeader, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <Text style={styles.chatsHeaderTitle}>Messages</Text>
        <Text style={styles.chatsHeaderSub}>{chatsList.length} conversations</Text>
      </LinearGradient>

      {loading ? (
        <View style={styles.chatsLoadingWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : chatsList.length === 0 ? (
        <View style={styles.chatsEmptyWrap}>
          <Ionicons name="chatbubbles-outline" size={56} color={colors.textMuted} />
          <Text style={styles.chatsEmptyTitle}>No conversations yet</Text>
          <Text style={styles.chatsEmptyText}>Contact a property owner to start chatting</Text>
        </View>
      ) : (
        <FlatList
          data={chatsList}
          keyExtractor={i => i.id}
          contentContainerStyle={styles.chatsList}
          renderItem={({ item }) => {
            const otherName = item.ownerName || 'Owner';
            const unread = item.unread || 0;
            return (
              <TouchableOpacity
                style={styles.chatsItem}
                onPress={() => navigation.navigate('ChatRoom', { chatId: item.id, chatName: otherName })}
              >
                <View style={styles.chatsAvatar}>
                  <LinearGradient colors={['#45A194', '#003366']} style={styles.chatsAvatarGrad}>
                    <Text style={styles.chatsAvatarText}>{otherName.charAt(0).toUpperCase()}</Text>
                  </LinearGradient>
                </View>
                <View style={styles.chatsInfo}>
                  <View style={styles.chatsTopRow}>
                    <Text style={styles.chatsName} numberOfLines={1}>{otherName}</Text>
                    <Text style={styles.chatsTime}>{item.time}</Text>
                  </View>
                  <View style={styles.chatsBottomRow}>
                    <Text style={styles.chatsLastMsg} numberOfLines={1}>
                      {item.lastMessage || 'No messages yet'}
                    </Text>
                    {unread > 0 && (
                      <View style={styles.chatsUnreadBadge}>
                        <Text style={styles.chatsUnreadText}>{unread}</Text>
                      </View>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chatsContainer: { flex: 1, backgroundColor: colors.background },
  chatsHeader: { paddingHorizontal: 20, paddingBottom: 14 },
  chatsHeaderTitle: { fontSize: 24, color: '#fff', fontFamily: 'PlusJakartaSans_800ExtraBold' },
  chatsHeaderSub: { color: colors.textSecondary, fontSize: 13, marginTop: 2, fontFamily: 'PlusJakartaSans_500Medium' },
  chatsLoadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  chatsEmptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  chatsEmptyTitle: { color: '#fff', fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold', marginTop: 16 },
  chatsEmptyText: { color: colors.textMuted, marginTop: 8, textAlign: 'center', fontFamily: 'PlusJakartaSans_500Medium' },
  chatsList: { padding: 16, paddingBottom: 100 },
  chatsItem: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 16,
    padding: 14, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
  },
  chatsAvatar: { marginRight: 12 },
  chatsAvatarGrad: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  chatsAvatarText: { color: '#fff', fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold' },
  chatsInfo: { flex: 1 },
  chatsTopRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  chatsName: { color: '#fff', fontSize: 15, flex: 1, fontFamily: 'PlusJakartaSans_600SemiBold' },
  chatsTime: { color: colors.textMuted, fontSize: 11, fontFamily: 'PlusJakartaSans_500Medium' },
  chatsBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chatsLastMsg: { color: colors.textSecondary, fontSize: 13, flex: 1, fontFamily: 'PlusJakartaSans_500Medium' },
  chatsUnreadBadge: {
    backgroundColor: '#45A194', borderRadius: 10,
    minWidth: 20, height: 20, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 5,
  },
  chatsUnreadText: { color: '#fff', fontSize: 11, fontFamily: 'PlusJakartaSans_700Bold' },
});
