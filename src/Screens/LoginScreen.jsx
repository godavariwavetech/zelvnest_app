import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ScrollView,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { sendLoginOtp } from '../api/auth';
import { TEST_LOGIN_NUMBER, TEST_LOGIN_OTP } from '../api/config';

const loginBg = require('../assets/loginBgImg.png');
const loginFooter = require('../assets/LoginFooterImg.png');

const PRIMARY = '#0C97A7';
const TEXT_DARK = '#1A1A1A';
const TEXT_MUTED = '#6B7280';

function LoginScreen({ onContinue }) {
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  // While the keyboard is open, pull the card to the top so the Continue button
  // isn't hidden behind the keyboard.
  const [kbOpen, setKbOpen] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setKbOpen(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKbOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleContinue = async () => {
    if (phone.length !== 10) {
      Alert.alert('Invalid number', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    // Static test login: skip the OTP SMS and hand OtpScreen the fixed code.
    if (phone === TEST_LOGIN_NUMBER) {
      console.log('[LOGIN] Test number used, using static OTP');
      if (onContinue) onContinue({ phone, loginotp: TEST_LOGIN_OTP });
      return;
    }
    try {
      setLoading(true);
      console.log('[LOGIN] Continue pressed, requesting OTP for', phone);
      const res = await sendLoginOtp(phone);
      if (res && res.status === 200) {
        console.log('[LOGIN] OTP sent successfully. loginotp:', res.loginotp);
        if (onContinue) onContinue({ phone, loginotp: String(res.loginotp) });
      } else {
        console.log('[LOGIN] OTP request failed:', res);
        Alert.alert('Unable to send OTP', (res && res.message) || 'Please try again later.');
      }
    } catch (e) {
      console.log('[LOGIN] OTP request error:', e.message);
      Alert.alert('Network error', 'Could not reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.bg}>
      <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

      {/* Fixed artwork: illustration pinned to the top, footer pinned to the
          bottom. Both are absolute, so they stay put when the keyboard opens. */}
      <Image source={loginBg} style={styles.bgImg} resizeMode="cover" />
      <Image source={loginFooter} style={styles.footerImg} resizeMode="contain" />

      {/* Only the card moves: it shifts up when the keyboard appears. On
          Android, behavior="height" fights the system's adjustResize and causes
          a continuous relayout/blink, so we leave it to the OS (undefined). */}
      <KeyboardAvoidingView
        style={styles.cardWrap}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.cardScroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.card, kbOpen && styles.cardKbOpen]}>
            <Text style={styles.title}>Login</Text>
            <Text style={styles.subtitle}>Login with your mobile number</Text>

            <View style={styles.inputRow}>
              <Text style={styles.countryCode}>+91</Text>
              <TextInput
                style={styles.input}
                placeholder="9965822588"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
                maxLength={10}
                value={phone}
                onChangeText={setPhone}
              />
            </View>

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              activeOpacity={0.85}
              onPress={handleContinue}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>Continue</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  // Illustration pinned to the top; stays fixed when the keyboard opens.
  bgImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: wp('100%'),
    height: hp('55%'),
  },
  // Centered between the two images; this is the only part that moves with the
  // keyboard (wrapped in KeyboardAvoidingView).
  cardWrap: {
    flex: 1,
  },
  // Centers the card; when the keyboard shrinks the area, the card can scroll
  // so the Continue button stays reachable above the keyboard.
  cardScroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    marginTop: hp('12%'),
    marginHorizontal: wp(4),
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: wp(6),
    paddingTop: hp(3.5),
    paddingBottom: hp(4),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  // Keyboard open: nudge the card up a little (stays centered) so the Continue
  // button clears the keyboard without jumping to the top.
  cardKbOpen: {
    marginTop: hp('-12%'),
  },
  title: {
    fontSize: wp('7%'),
    fontWeight: '800',
    color: TEXT_DARK,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: hp(0.8),
    fontSize: wp(4.5),
    color: TEXT_MUTED,
    textAlign: 'center',
  },
  inputRow: {
    marginTop: hp(3),
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: wp(5),
    height: hp('6%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  countryCode: {
    fontSize: wp('4.5%'),
    fontWeight: '800',
    color: TEXT_DARK,
    marginRight: wp(4),
  },
  input: {
    flex: 1,
    fontSize: wp('4.5%'),
    color: TEXT_DARK,
    padding: 0,
  },
  button: {
    marginTop: hp(2.5),
    backgroundColor: PRIMARY,
    borderRadius: 14,
    height: hp('6%'),
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: wp('4.5%'),
    fontWeight: '700',
  },
  // Footer artwork pinned to the bottom; stays fixed when the keyboard opens.
  footerImg: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: wp('100%'),
    height: hp('26%'),
  },
});

export default LoginScreen;
