import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
  StatusBar, KeyboardAvoidingView, Platform, Keyboard
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { localMessages, addLocalMessage } from '../utils/localStore';

export default function ChatRoomScreen({ route, navigation }) {
  const { chatId, chatName } = route.params;
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const listRef = useRef();

  useEffect(() => {
    // Load messages from localStore
    const list = localMessages[chatId] || [];
    setMessages([...list]);
  }, [chatId]);

  const handleSend = () => {
    if (!inputText.trim()) return;
    const text = inputText.trim();
    setInputText('');
    Keyboard.dismiss();

    addLocalMessage(chatId, text);
    const updatedList = localMessages[chatId] || [];
    setMessages([...updatedList]);

    // Scroll to bottom
    setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 100);

    // Simulate owner auto reply after 1.5 seconds for complete prototype flow!
    setTimeout(() => {
      const ownerReply = {
        id: 'reply_' + Date.now(),
        sender: 'owner',
        text: 'Thanks for reaching out! I will check and get back to you shortly.',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      if (!localMessages[chatId]) {
        localMessages[chatId] = [];
      }
      localMessages[chatId].push(ownerReply);
      setMessages([...localMessages[chatId]]);
      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }, 1500);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.roomContainer}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <LinearGradient
        colors={['#0F0F1A', '#1A1A2E']}
        style={[styles.roomHeader, { paddingTop: Math.max(insets.top, 16) + 10 }]}
      >
        <TouchableOpacity style={styles.roomBackBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.roomHeaderTitleWrap}>
          <Text style={styles.roomHeaderTitle}>{chatName}</Text>
          <Text style={styles.roomHeaderSub}>Online</Text>
        </View>
        <TouchableOpacity style={styles.roomCallBtn}>
          <Ionicons name="call-outline" size={20} color="#45A194" />
        </TouchableOpacity>
      </LinearGradient>

      {/* Message List */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={item => item.id}
        contentContainerStyle={[styles.roomList, { paddingBottom: 20 }]}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        renderItem={({ item }) => {
          const isUser = item.sender === 'user';
          return (
            <View style={[styles.roomMsgRow, isUser ? styles.roomMsgRowUser : styles.roomMsgRowOwner]}>
              <View style={[styles.roomBubble, isUser ? styles.roomBubbleUser : styles.roomBubbleOwner]}>
                <Text style={[styles.roomMsgText, isUser ? styles.roomMsgTextUser : styles.roomMsgTextOwner]}>
                  {item.text}
                </Text>
                <Text style={styles.roomMsgTime}>{item.time}</Text>
              </View>
            </View>
          );
        }}
      />

      {/* Input area */}
      <View style={[styles.roomInputBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <TextInput
          placeholder="Type your message..."
          placeholderTextColor={colors.textMuted}
          style={styles.roomTextInput}
          value={inputText}
          onChangeText={setInputText}
        />
        <TouchableOpacity style={styles.roomSendBtn} onPress={handleSend}>
          <LinearGradient colors={['#45A194', '#003366']} style={styles.roomSendGrad}>
            <Ionicons name="send" size={16} color="#fff" />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  roomContainer: { flex: 1, backgroundColor: colors.background },
  roomHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  roomBackBtn: { padding: 4, marginRight: 8 },
  roomHeaderTitleWrap: { flex: 1 },
  roomHeaderTitle: { color: '#fff', fontSize: 16, fontFamily: 'PlusJakartaSans_700Bold' },
  roomHeaderSub: { color: '#10B981', fontSize: 11, fontFamily: 'PlusJakartaSans_500Medium', marginTop: 1 },
  roomCallBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)'
  },
  roomList: { padding: 16 },
  roomMsgRow: { flexDirection: 'row', marginBottom: 12, width: '100%' },
  roomMsgRowUser: { justifyContent: 'flex-end' },
  roomMsgRowOwner: { justifyContent: 'flex-start' },
  roomBubble: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    maxWidth: '80%',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
  },
  roomBubbleUser: {
    backgroundColor: '#45A194',
    borderBottomRightRadius: 4,
  },
  roomBubbleOwner: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  roomMsgText: { fontSize: 14, lineHeight: 20 },
  roomMsgTextUser: { color: '#fff', fontFamily: 'PlusJakartaSans_500Medium' },
  roomMsgTextOwner: { color: '#F8FAFC', fontFamily: 'PlusJakartaSans_500Medium' },
  roomMsgTime: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 9,
    fontFamily: 'PlusJakartaSans_500Medium',
    alignSelf: 'flex-end',
    marginTop: 4,
  },
  roomInputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: '#0F1622',
  },
  roomTextInput: {
    flex: 1,
    height: 44,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 22,
    paddingHorizontal: 18,
    color: '#fff',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    marginRight: 10,
  },
  roomSendBtn: { borderRadius: 22, overflow: 'hidden' },
  roomSendGrad: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    paddingLeft: 2,
  },
});
