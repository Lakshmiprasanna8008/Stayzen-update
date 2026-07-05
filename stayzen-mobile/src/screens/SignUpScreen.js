import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator,
  Alert, StatusBar, Dimensions, Image
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import {
  createUserWithEmailAndPassword,
  updateProfile
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { colors } from '../theme/colors';

const { width } = Dimensions.get('window');

export default function SignUpScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  
  // Form fields
  const [profilePic, setProfilePic] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  // OTP states
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [timer, setTimer] = useState(0);
  
  // UI states
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  // Verification Helper Functions
  const isEmailValid = (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  const isPhoneValid = (val) => /^\d{10}$/.test(val);
  const isNameValid = (val) => val.trim().length >= 3;
  const isPasswordValid = (val) => val.length >= 6;
  const isConfirmPasswordValid = (val) => val === password && val.length >= 6;
  const isOtpValid = (val) => val === '123456';

  // OTP Resend Timer
  useEffect(() => {
    let interval = null;
    if (timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [timer]);

  // Image Picker Handler
  const handlePickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Sorry, we need camera roll permissions to upload profile pictures.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setProfilePic(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Unable to pick image. Please try again.');
    }
  };

  // OTP Sender Simulation
  const handleSendOTP = () => {
    if (!isPhoneValid(phone)) {
      return Alert.alert('Invalid Number', 'Please enter a valid 10-digit mobile number.');
    }

    setOtpLoading(true);
    setTimeout(() => {
      setOtpLoading(false);
      setOtpSent(true);
      setTimer(60);
      Alert.alert(
        'OTP Sent!',
        `A verification code has been simulated for testing.\n\nUse Code: 123456 to verify.`,
        [{ text: 'OK' }]
      );
    }, 1200);
  };

  // OTP Verification Simulation
  const handleVerifyOTP = () => {
    if (otp === '123456') {
      setOtpVerified(true);
      Alert.alert('Success', 'Mobile number verified successfully!');
    } else {
      Alert.alert('Verification Failed', 'Incorrect OTP. Please enter 123456.');
    }
  };

  // Sign Up Action Handler
  const handleSignUp = async () => {
    if (!isNameValid(name)) return Alert.alert('Missing Field', 'Full Name must be at least 3 characters.');
    if (!isEmailValid(email)) return Alert.alert('Missing Field', 'Please enter a valid email address.');
    if (!isPhoneValid(phone)) return Alert.alert('Missing Field', 'Please enter a 10-digit phone number.');
    if (!otpVerified) return Alert.alert('Verification Needed', 'Please verify your phone number via OTP.');
    if (!isPasswordValid(password)) return Alert.alert('Weak Password', 'Password must be at least 6 characters.');
    if (password !== confirmPassword) return Alert.alert('Password Mismatch', 'Passwords do not match.');
    if (!agreed) return Alert.alert('Consent Required', 'You must agree to the Terms of Service & Privacy Policy.');

    setLoading(true);
    try {
      // Create Firebase Auth user
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      
      // Update Auth Display Name
      await updateProfile(user, {
        displayName: name,
        photoURL: profilePic || null
      });

      // Save user record to Firestore database - writing both mobile and website schema fields
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        displayName: name, // for mobile app compatibility
        fullName: name, // for website compatibility
        email,
        phone, // for mobile app compatibility
        phoneNumber: phone, // for website compatibility
        photoURL: profilePic || null,
        totalBookings: 0,
        totalReviews: 0,
        totalFavorites: 0,
        role: 'user', // for website permission checks
        createdAt: serverTimestamp(),
      });
      
    } catch (err) {
      let friendlyMessage = err.message;
      if (err.code === 'auth/email-already-in-use') {
        friendlyMessage = 'This email address is already registered. Please log in instead.';
      } else if (err.code === 'auth/invalid-email') {
        friendlyMessage = 'The email address is invalid.';
      } else if (err.code === 'auth/operation-not-allowed') {
        friendlyMessage = 'Email/password accounts are not enabled.';
      } else if (err.code === 'auth/weak-password') {
        friendlyMessage = 'The password is too weak.';
      }
      Alert.alert('Registration Failed', friendlyMessage);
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
      <LinearGradient colors={['#0F0F1A', '#131324', '#0F0F1A']} style={StyleSheet.absoluteFill} />

      {/* Glow Blobs */}
      <View style={[styles.glowBlob, { backgroundColor: colors.primary, top: -50, left: -60, width: 280, height: 280, borderRadius: 140, opacity: 0.1 }]} />
      <View style={[styles.glowBlob, { backgroundColor: colors.primaryLight, bottom: 100, right: -60, width: 260, height: 260, borderRadius: 130, opacity: 0.05 }]} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerInner}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Sign Up</Text>
          <View style={{ width: 40 }} />
        </View>
      </View>

      <ScrollView 
        contentContainerStyle={styles.scroll} 
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Profile Pic Picker */}
        <View style={styles.avatarSection}>
          <TouchableOpacity onPress={handlePickImage} style={styles.avatarOuter} activeOpacity={0.8}>
            <LinearGradient colors={['#45A194', '#003366']} style={styles.avatarGradient}>
              {profilePic ? (
                <Image source={{ uri: profilePic }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Ionicons name="camera-outline" size={32} color="#fff" />
                  <Text style={styles.avatarPlaceholderText}>Add Photo</Text>
                </View>
              )}
            </LinearGradient>
            <View style={styles.cameraIconWrap}>
              <Ionicons name="pencil" size={12} color="#fff" />
            </View>
          </TouchableOpacity>
          <Text style={styles.avatarHelp}>Upload your profile picture</Text>
        </View>

        {/* Form Container */}
        <View style={styles.glassCard}>
          {/* Full Name */}
          <View style={[
            styles.inputWrap,
            focusedField === 'name' && styles.inputWrapFocused,
            name && isNameValid(name) && styles.inputWrapSuccess
          ]}>
            <Ionicons name="person-outline" size={18} color={focusedField === 'name' ? colors.primaryLight : colors.textMuted} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Full Name"
              placeholderTextColor={colors.textMuted}
              value={name}
              onChangeText={setName}
              onFocus={() => setFocusedField('name')}
              onBlur={() => setFocusedField(null)}
              autoCorrect={false}
            />
            <Ionicons 
              name={name ? (isNameValid(name) ? "checkmark-circle" : "warning-outline") : "checkmark-circle"} 
              size={18} 
              color={name ? (isNameValid(name) ? colors.success : colors.accent) : "transparent"} 
              style={styles.inputStatusIcon} 
            />
          </View>

          {/* Email */}
          <View style={[
            styles.inputWrap,
            focusedField === 'email' && styles.inputWrapFocused,
            email && isEmailValid(email) && styles.inputWrapSuccess
          ]}>
            <Ionicons name="mail-outline" size={18} color={focusedField === 'email' ? colors.primaryLight : colors.textMuted} style={styles.inputIcon} />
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

          {/* Phone & Send OTP Row */}
          <View style={styles.phoneSection}>
            <View style={[
              styles.inputWrap,
              { flex: 1, marginBottom: 0 },
              focusedField === 'phone' && styles.inputWrapFocused,
              phone && isPhoneValid(phone) && styles.inputWrapSuccess
            ]}>
              <Ionicons name="phone-portrait-outline" size={18} color={focusedField === 'phone' ? colors.primaryLight : colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Mobile Number"
                placeholderTextColor={colors.textMuted}
                value={phone}
                onChangeText={(val) => {
                  setPhone(val);
                  setOtpVerified(false);
                  setOtpSent(false);
                }}
                keyboardType="phone-pad"
                maxLength={10}
                onFocus={() => setFocusedField('phone')}
                onBlur={() => setFocusedField(null)}
              />
              <Ionicons 
                name={phone ? (isPhoneValid(phone) ? "checkmark-circle" : "warning-outline") : "checkmark-circle"} 
                size={18} 
                color={phone ? (isPhoneValid(phone) ? colors.success : colors.accent) : "transparent"} 
                style={styles.inputStatusIcon} 
              />
            </View>

            <TouchableOpacity 
              onPress={handleSendOTP} 
              disabled={otpLoading || !isPhoneValid(phone) || (otpSent && timer > 0)}
              style={[
                styles.sendOtpBtn, 
                (!isPhoneValid(phone) || (otpSent && timer > 0)) && styles.sendOtpBtnDisabled
              ]}
              activeOpacity={0.8}
            >
              {otpLoading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.sendOtpText}>
                  {otpSent ? (timer > 0 ? `${timer}s` : 'Resend') : 'Send OTP'}
                </Text>
              )}
            </TouchableOpacity>
          </View>

          {/* OTP Input Block (Only shows when OTP is sent) */}
          {otpSent && !otpVerified && (
            <View style={styles.otpBlock}>
              <Text style={styles.otpTitle}>Verify Mobile Number</Text>
              <View style={styles.otpInputRow}>
                <View style={[
                  styles.inputWrap,
                  { flex: 1, marginBottom: 0 },
                  focusedField === 'otp' && styles.inputWrapFocused
                ]}>
                  <Ionicons name="shield-checkmark-outline" size={18} color={focusedField === 'otp' ? colors.primaryLight : colors.textMuted} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter 6-digit OTP"
                    placeholderTextColor={colors.textMuted}
                    value={otp}
                    onChangeText={setOtp}
                    keyboardType="number-pad"
                    maxLength={6}
                    onFocus={() => setFocusedField('otp')}
                    onBlur={() => setFocusedField(null)}
                  />
                </View>
                <TouchableOpacity 
                  onPress={handleVerifyOTP} 
                  disabled={otp.length !== 6}
                  style={[styles.verifyOtpBtn, otp.length !== 6 && styles.verifyOtpBtnDisabled]}
                  activeOpacity={0.8}
                >
                  <Text style={styles.verifyOtpText}>Verify</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Verified Label */}
          {otpVerified && (
            <View style={styles.verifiedLabelRow}>
              <Ionicons name="checkmark-circle" size={16} color={colors.success} />
              <Text style={styles.verifiedLabelText}>Phone verified successfully</Text>
            </View>
          )}

          {/* Password */}
          <View style={[
            styles.inputWrap,
            focusedField === 'password' && styles.inputWrapFocused,
            password && isPasswordValid(password) && styles.inputWrapSuccess
          ]}>
            <Ionicons name="lock-closed-outline" size={18} color={focusedField === 'password' ? colors.primaryLight : colors.textMuted} style={styles.inputIcon} />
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

          {/* Confirm Password */}
          <View style={[
            styles.inputWrap,
            focusedField === 'confirmPassword' && styles.inputWrapFocused,
            confirmPassword && isConfirmPasswordValid(confirmPassword) && styles.inputWrapSuccess
          ]}>
            <Ionicons name="lock-closed-outline" size={18} color={focusedField === 'confirmPassword' ? colors.primaryLight : colors.textMuted} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { paddingRight: 40 }]}
              placeholder="Confirm Password"
              placeholderTextColor={colors.textMuted}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showConfirmPass}
              autoCapitalize="none"
              autoCorrect={false}
              onFocus={() => setFocusedField('confirmPassword')}
              onBlur={() => setFocusedField(null)}
            />
            <TouchableOpacity onPress={() => setShowConfirmPass(!showConfirmPass)} style={styles.eyeBtn}>
              <Ionicons name={showConfirmPass ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Privacy Policy Tickbox */}
          <TouchableOpacity 
            onPress={() => setAgreed(!agreed)} 
            style={styles.checkboxRow} 
            activeOpacity={0.8}
          >
            <View style={[styles.checkbox, agreed && styles.checkboxChecked]}>
              {agreed && <Ionicons name="checkmark" size={14} color="#fff" />}
            </View>
            <Text style={styles.checkboxLabel}>
              I agree to the <Text style={styles.checkboxLink}>Terms of Service</Text> and <Text style={styles.checkboxLink}>Privacy Policy</Text>
            </Text>
          </TouchableOpacity>

          {/* Create Account Button */}
          <TouchableOpacity 
            onPress={handleSignUp} 
            disabled={loading} 
            style={styles.submitBtnWrap} 
            activeOpacity={0.8}
          >
            <LinearGradient 
              colors={
                (name && email && phone && otpVerified && password && confirmPassword === password && agreed)
                  ? [colors.primary, colors.primaryDark]
                  : ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)']
              } 
              style={styles.submitBtn} 
              start={{ x: 0, y: 0 }} 
              end={{ x: 1, y: 0 }}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <View style={styles.submitBtnInner}>
                  <Text style={[
                    styles.submitText,
                    !(name && email && phone && otpVerified && password && confirmPassword === password && agreed) && { color: colors.textMuted }
                  ]}>Create Account</Text>
                  <Ionicons name="arrow-forward" size={18} color={
                    (name && email && phone && otpVerified && password && confirmPassword === password && agreed) ? "#fff" : colors.textMuted
                  } style={styles.submitArrow} />
                </View>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* Navigation Toggle */}
          <View style={styles.switchRow}>
            <Text style={styles.switchText}>Already have an account?</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Auth')}>
              <Text style={styles.switchLink}> Sign In</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: colors.background 
  },
  glowBlob: {
    position: 'absolute',
  },
  header: {
    backgroundColor: 'transparent',
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 56,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  scroll: { 
    flexGrow: 1, 
    paddingHorizontal: 24, 
    paddingTop: 16,
    paddingBottom: 40
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarOuter: {
    position: 'relative',
    width: 100,
    height: 100,
    borderRadius: 50,
    padding: 3,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  avatarGradient: {
    width: '100%',
    height: '100%',
    borderRadius: 47,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarPlaceholderText: {
    color: '#fff',
    fontSize: 10,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    marginTop: 4,
  },
  cameraIconWrap: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: '#0D0D19',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarHelp: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: 'PlusJakartaSans_500Medium',
    marginTop: 8,
  },
  glassCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 26,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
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
  phoneSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  sendOtpBtn: {
    height: 52,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 90,
  },
  sendOtpBtnDisabled: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  sendOtpText: {
    color: '#fff',
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  otpBlock: {
    backgroundColor: 'rgba(69, 161, 148, 0.05)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(69, 161, 148, 0.15)',
    marginBottom: 16,
  },
  otpTitle: {
    color: colors.primaryLight,
    fontSize: 12,
    fontFamily: 'PlusJakartaSans_700Bold',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  otpInputRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  verifyOtpBtn: {
    height: 52,
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: '#10B981',
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifyOtpBtnDisabled: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  verifyOtpText: {
    color: '#fff',
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  verifiedLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
    paddingLeft: 4,
  },
  verifiedLabelText: {
    color: '#10B981',
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkboxLabel: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 12,
    fontFamily: 'PlusJakartaSans_500Medium',
    lineHeight: 18,
  },
  checkboxLink: {
    color: colors.primaryLight,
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
    marginTop: 20,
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
});
