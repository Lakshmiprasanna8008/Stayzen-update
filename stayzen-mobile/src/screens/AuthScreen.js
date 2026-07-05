import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator,
  Alert, StatusBar, Dimensions, Image
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';
import logoImg from '../../assets/logo.png';

const { width, height } = Dimensions.get('window');

export default function AuthScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { login, loginWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const isEmailValid = (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  const isPasswordValid = (val) => val.length >= 6;

  const getFriendlyError = (err) => {
    const code = err.code || '';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Invalid email or password. Please verify your credentials and try again.';
    }
    if (code === 'auth/user-disabled') {
      return 'This account has been disabled. Please contact support.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many failed login attempts. Please try again in a few minutes.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Network error. Please check your internet connection.';
    }
    return err.message || 'An unexpected error occurred during authentication.';
  };

  const handleAuth = async () => {
    if (!email || !password) return Alert.alert('Missing Info', 'Please enter your email and password.');
    if (!isEmailValid(email)) return Alert.alert('Invalid Email', 'Please enter a valid email address.');
    if (password.length < 6) return Alert.alert('Weak Password', 'Password must be at least 6 characters.');

    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      Alert.alert('Sign In Failed', getFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      return Alert.alert('Email Required', 'Please enter your email address first so we can send a reset link.');
    }
    if (!isEmailValid(email)) {
      return Alert.alert('Invalid Email', 'Please enter a valid email address.');
    }
    
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      Alert.alert('Reset Email Sent', `A password reset link has been sent to ${email}. Please check your inbox (and spam folder).`);
    } catch (err) {
      Alert.alert('Error', getFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      Alert.alert('Google Sign-In Failed', getFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar barStyle="light-content" backgroundColor="#0F0F1A" />
      
      {/* Background Deep Layer */}
      <LinearGradient colors={['#0F0F1A', '#131324', '#0F0F1A']} style={StyleSheet.absoluteFill} />

      {/* Decorative Ambient Glow Blobs */}
      <View style={[styles.glowBlob, { backgroundColor: colors.primary, top: -50, left: -60, width: 280, height: 280, borderRadius: 140, opacity: 0.12 }]} />
      <View style={[styles.glowBlob, { backgroundColor: colors.primaryLight, bottom: 100, right: -60, width: 260, height: 260, borderRadius: 130, opacity: 0.06 }]} />
      <View style={[styles.glowBlob, { backgroundColor: colors.primaryDark, top: 300, right: width * 0.5 - 100, width: 200, height: 200, borderRadius: 100, opacity: 0.08 }]} />

      <ScrollView 
        contentContainerStyle={[styles.scroll, { paddingTop: Math.max(insets.top, 16) + 12 }]} 
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Branding Logo Block */}
        <View style={styles.logoContainer}>
          <Image
            source={logoImg}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={styles.tagline}>PREMIUM COLIVING SPACE & PG FINDER</Text>
        </View>

        {/* Auth Glass Card */}
        <View style={styles.glassCard}>
          <Text style={styles.cardTitle}>Welcome Back</Text>
          <Text style={styles.cardSubtitle}>
            Sign in to access your customized stays
          </Text>

          {/* Email Field */}
          <View style={[
            styles.inputWrap,
            focusedField === 'email' && styles.inputWrapFocused,
            email && isEmailValid(email) && styles.inputWrapSuccess
          ]}>
            <Ionicons 
              name="mail-outline" 
              size={18} 
              color={focusedField === 'email' ? colors.primaryLight : colors.textMuted} 
              style={styles.inputIcon} 
            />
            <TextInput
              style={styles.input}
              placeholder="Email Address"
              placeholderTextColor={colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              onFocus={() => setFocusedField('email')}
              onBlur={() => setFocusedField(null)}
            />
            <Ionicons 
              name={email ? (isEmailValid(email) ? "checkmark-circle" : "warning-outline") : "checkmark-circle"} 
              size={18} 
              color={email ? (isEmailValid(email) ? colors.success : colors.accent) : "transparent"} 
              style={styles.inputStatusIcon} 
            />
          </View>

          {/* Password Field */}
          <View style={[
            styles.inputWrap,
            focusedField === 'password' && styles.inputWrapFocused,
            password && isPasswordValid(password) && styles.inputWrapSuccess
          ]}>
            <Ionicons 
              name="lock-closed-outline" 
              size={18} 
              color={focusedField === 'password' ? colors.primaryLight : colors.textMuted} 
              style={styles.inputIcon} 
            />
            <TextInput
              style={[styles.input, { paddingRight: 40 }]}
              placeholder="Password"
              placeholderTextColor={colors.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPass}
              autoCapitalize="none"
              autoCorrect={false}
              onFocus={() => setFocusedField('password')}
              onBlur={() => setFocusedField(null)}
            />
            <TouchableOpacity onPress={() => setShowPass(!showPass)} style={styles.eyeBtn}>
              <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Forgot Password */}
          <TouchableOpacity onPress={handleForgotPassword} style={styles.forgotPassContainer}>
            <Text style={styles.forgotPassText}>Forgot Password?</Text>
          </TouchableOpacity>

          {/* Submit Action Button */}
          <TouchableOpacity onPress={handleAuth} disabled={loading} style={styles.submitBtnWrap} activeOpacity={0.8}>
            <LinearGradient 
              colors={[colors.primary, colors.primaryDark]} 
              style={styles.submitBtn} 
              start={{ x: 0, y: 0 }} 
              end={{ x: 1, y: 0 }}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <View style={styles.submitBtnInner}>
                  <Text style={styles.submitText}>Sign In</Text>
                  <Ionicons name="arrow-forward" size={18} color="#fff" style={styles.submitArrow} />
                </View>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* Toggle Screen Flow */}
          <View style={styles.switchRow}>
            <Text style={styles.switchText}>Don't have an account?</Text>
            <TouchableOpacity onPress={() => navigation.navigate('SignUp')}>
              <Text style={styles.switchLink}> Sign Up</Text>
            </TouchableOpacity>
          </View>

          {/* Social Sign-In Divider */}
          <View style={styles.dividerContainer}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or continue with</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Social Buttons */}
          <View style={styles.socialButtonsContainer}>
            <TouchableOpacity style={styles.socialButton} onPress={handleGoogleSignIn} activeOpacity={0.7}>
              <Ionicons name="logo-google" size={18} color="#fff" />
              <Text style={styles.socialButtonText}>Continue with Google</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Feature Highlights Footer */}
        <View style={styles.featuresRow}>
          {[
            { text: '1000+ Verified PGs', icon: 'shield-checkmark-outline' },
            { text: 'Instant Chat', icon: 'chatbubble-ellipses-outline' },
            { text: 'Secure Payments', icon: 'card-outline' }
          ].map((f, i) => (
            <View key={i} style={styles.featureChip}>
              <Ionicons name={f.icon} size={11} color={colors.primaryLight} style={{ marginRight: 4 }} />
              <Text style={styles.featureText}>{f.text}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  glowBlob: {
    position: 'absolute',
    transform: [{ scale: 1 }],
  },
  scroll: { 
    flexGrow: 1, 
    paddingHorizontal: 24, 
    justifyContent: 'center', 
    paddingBottom: 40
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 24,
    marginTop: 20,
  },
  logoImage: {
    width: width - 48,
    height: 180,
    marginTop: -40,
    marginBottom: -30,
  },
  tagline: { 
    fontSize: 9, 
    color: colors.textMuted, 
    fontFamily: 'PlusJakartaSans_700Bold',
    letterSpacing: 2, 
    marginTop: 4,
    textTransform: 'uppercase'
  },
  glassCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 26,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  cardTitle: { 
    fontSize: 22, 
    color: '#fff', 
    fontFamily: 'PlusJakartaSans_700Bold',
    marginBottom: 4,
    textAlign: 'center'
  },
  cardSubtitle: { 
    color: colors.textSecondary, 
    fontSize: 12, 
    fontFamily: 'PlusJakartaSans_500Medium',
    marginBottom: 24, 
    textAlign: 'center',
    lineHeight: 18
  },
  inputWrap: {
    flexDirection: 'row', 
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 14, 
    borderWidth: 1, 
    borderColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 16, 
    height: 52, 
    marginBottom: 16,
    position: 'relative'
  },
  inputWrapFocused: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(69, 161, 148, 0.03)',
  },
  inputWrapSuccess: {
    borderColor: 'rgba(16, 185, 129, 0.2)',
  },
  inputIcon: { 
    marginRight: 12 
  },
  inputStatusIcon: {
    marginLeft: 8
  },
  input: { 
    flex: 1, 
    color: '#fff', 
    fontSize: 14,
    fontFamily: 'PlusJakartaSans_500Medium',
    height: '100%'
  },
  eyeBtn: { 
    position: 'absolute',
    right: 16,
    padding: 4 
  },
  forgotPassContainer: {
    alignSelf: 'flex-end',
    marginBottom: 20,
    marginTop: -4,
  },
  forgotPassText: {
    color: colors.primaryLight,
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
  submitBtnWrap: { 
    marginTop: 4 
  },
  submitBtn: {
    height: 52, 
    borderRadius: 14,
    justifyContent: 'center', 
    alignItems: 'center',
    shadowColor: colors.primary, 
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3, 
    shadowRadius: 10, 
    elevation: 8,
  },
  submitBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: { 
    color: '#fff', 
    fontSize: 15, 
    fontFamily: 'PlusJakartaSans_700Bold',
    letterSpacing: 0.5 
  },
  submitArrow: {
    marginLeft: 6,
  },
  switchRow: { 
    flexDirection: 'row', 
    justifyContent: 'center', 
    marginTop: 18,
    marginBottom: 4
  },
  switchText: { 
    color: colors.textSecondary, 
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_500Medium',
  },
  switchLink: { 
    color: colors.primaryLight, 
    fontSize: 13, 
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 22,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  dividerText: {
    color: colors.textMuted,
    paddingHorizontal: 12,
    fontSize: 11,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 1
  },
  socialButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  socialButton: {
    flex: 1,
    flexDirection: 'row',
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  socialButtonText: {
    color: '#fff',
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
  featuresRow: { 
    flexDirection: 'row', 
    justifyContent: 'center', 
    flexWrap: 'wrap',
    gap: 8, 
    marginTop: 32 
  },
  featureChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(69, 161, 148, 0.06)',
    borderRadius: 20, 
    paddingHorizontal: 12, 
    paddingVertical: 6,
    borderWidth: 1, 
    borderColor: 'rgba(69, 161, 148, 0.15)',
  },
  featureText: { 
    color: colors.textSecondary, 
    fontSize: 10,
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
});

