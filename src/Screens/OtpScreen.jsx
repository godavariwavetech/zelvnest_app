import React, { useState, useRef, useEffect } from 'react';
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
import { sendLoginOtp, customerLogin } from '../api/auth';
import { updateCustomerProfile } from '../api/profile';
import { getTestLoginOtp } from '../api/config';

const loginBg = require('../assets/loginBgImg.png');
const loginFooter = require('../assets/LoginFooterImg.png');

const PRIMARY = '#0C97A7';
const TEXT_DARK = '#1A1A1A';
const TEXT_MUTED = '#6B7280';

const OTP_LENGTH = 4;
const RESEND_SECONDS = 26;

// Letters and spaces only, must start with a letter — same rule My Account uses,
// so a name accepted here is never rejected when the customer edits it later.
const NAME_PATTERN = /^\p{L}[\p{L}\p{M} ]*$/u;

function OtpScreen({ phone = '9965822588', loginotp = '', onContinue, onResend = null }) {
  const [otp, setOtp] = useState(Array(OTP_LENGTH).fill(''));
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [expectedOtp, setExpectedOtp] = useState(String(loginotp));
  const [loading, setLoading] = useState(false);
  // /customerlogin creates the customer row with nothing but the phone number
  // (insertcustomerMdl), so a first-time login comes back with no
  // customer_name. Ask for it here instead of letting the app open on a profile
  // that has no name — everything downstream (Profile header, the name on the
  // order) reads customer_name.
  const [askName, setAskName] = useState(false);
  const [pendingCustomer, setPendingCustomer] = useState(null);
  const [name, setName] = useState('');
  const inputs = useRef([]);
  // While the keyboard is open, pull the card up so the Continue button isn't
  // hidden behind the keyboard.
  const [kbOpen, setKbOpen] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setKbOpen(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKbOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setInterval(() => {
      setSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [seconds]);

  const handleChange = (text, index) => {
    const digit = text.replace(/[^0-9]/g, '').slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    if (digit && index < OTP_LENGTH - 1) {
      inputs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e, index) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const handleResend = async () => {
    if (seconds > 0) return;
    // Static test login: keep the fixed OTP, don't call the backend.
    const testOtp = getTestLoginOtp(phone);
    if (testOtp) {
      setExpectedOtp(testOtp);
      setOtp(Array(OTP_LENGTH).fill(''));
      setSeconds(RESEND_SECONDS);
      inputs.current[0]?.focus();
      if (onResend) onResend();
      return;
    }
    try {
      console.log('[OTP] Resend requested for', phone);
      const res = await sendLoginOtp(phone);
      if (res && res.status === 200) {
        setExpectedOtp(String(res.loginotp));
        console.log('[OTP] OTP resent. new loginotp:', res.loginotp);
      } else {
        console.log('[OTP] Resend failed:', res);
        Alert.alert('Unable to resend', (res && res.message) || 'Please try again later.');
      }
    } catch (e) {
      console.log('[OTP] Resend error:', e.message);
      Alert.alert('Network error', 'Could not reach the server. Please try again.');
    }
    setOtp(Array(OTP_LENGTH).fill(''));
    setSeconds(RESEND_SECONDS);
    inputs.current[0]?.focus();
    if (onResend) onResend();
  };

  const handleContinue = async () => {
    const entered = otp.join('');
    if (entered.length !== OTP_LENGTH) {
      Alert.alert('Incomplete OTP', `Please enter the ${OTP_LENGTH}-digit code.`);
      return;
    }
    // This backend has no server-side OTP validation endpoint, so verify the
    // code the user typed against the loginotp returned by getuserloginotp.
    if (expectedOtp && entered !== expectedOtp) {
      console.log('[OTP] Mismatch. entered:', entered, 'expected:', expectedOtp);
      Alert.alert('Invalid OTP', 'The code you entered is incorrect.');
      return;
    }
    try {
      setLoading(true);
      console.log('[OTP] OTP verified, calling customerlogin for', phone);
      const res = await customerLogin(phone);
      if (res && res.status === 200) {
        console.log('[OTP] Login success:', res.data);
        const savedName = String(res.data?.customer_name || '').trim();
        if (savedName) {
          if (onContinue) onContinue(res.data);
        } else {
          // First login (or an account that never got a name): collect it before
          // entering the app.
          setPendingCustomer(res.data);
          setAskName(true);
        }
      } else {
        console.log('[OTP] Login failed:', res);
        Alert.alert('Login failed', 'Something went wrong. Please try again.');
      }
    } catch (e) {
      console.log('[OTP] Login error:', e.message);
      Alert.alert('Network error', 'Could not reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Save the name on the customer row, then hand the enriched customer to the
  // app so the Profile header shows it straight away (instead of the
  // "Complete your profile" prompt a nameless account would get).
  const handleSaveName = async () => {
    const trimmed = name.trim().replace(/\s+/g, ' ');
    if (trimmed.length < 2) {
      Alert.alert('Enter your name', 'Please enter your name so we know who to deliver to.');
      return;
    }
    if (!NAME_PATTERN.test(trimmed)) {
      Alert.alert('Invalid name', 'Name should contain only letters and spaces.');
      return;
    }
    const customerId = pendingCustomer?.customer_id ?? pendingCustomer?.id;
    if (!customerId) {
      // Nothing to save against — don't strand the customer on this step.
      if (onContinue) onContinue({ ...pendingCustomer, customer_name: trimmed });
      return;
    }
    try {
      setLoading(true);
      // A brand-new row has no email / dob / image yet, so there is nothing to
      // preserve beyond the phone number the row was created with.
      const res = await updateCustomerProfile({
        customerId,
        name: trimmed,
        mobile: pendingCustomer?.customer_mobile_number || phone,
        email: '',
        dob: '',
        previousImage: '',
      });
      if (res && res.status === 200) {
        if (onContinue) onContinue({ ...pendingCustomer, customer_name: trimmed });
      } else {
        console.log('[OTP] Save name failed:', res);
        Alert.alert('Could not save your name', 'Please try again.');
      }
    } catch (e) {
      console.log('[OTP] Save name error:', e.message);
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
            {askName ? (
              <>
                <Text style={styles.title}>What's your name?</Text>
                <Text style={styles.subtitle}>
                  We'll use it on your orders and deliveries.
                </Text>

                <TextInput
                  style={styles.nameInput}
                  value={name}
                  onChangeText={setName}
                  placeholder="Full name"
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="words"
                  autoCorrect={false}
                  maxLength={40}
                  returnKeyType="done"
                  autoFocus
                  onSubmitEditing={handleSaveName}
                />

                <TouchableOpacity
                  style={[styles.button, loading && styles.buttonDisabled]}
                  activeOpacity={0.85}
                  onPress={handleSaveName}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.buttonText}>Continue</Text>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              <>
            <Text style={styles.title}>OTP Verification</Text>
            <Text style={styles.subtitle}>We Have Sent a verification code to</Text>
            <Text style={styles.phone}>+91 {phone}</Text>

            <View style={styles.otpRow}>
              {otp.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(ref) => {
                    inputs.current[index] = ref;
                  }}
                  style={[styles.otpBox, digit ? styles.otpBoxFilled : null]}
                  keyboardType="number-pad"
                  maxLength={1}
                  value={digit}
                  onChangeText={(text) => handleChange(text, index)}
                  onKeyPress={(e) => handleKeyPress(e, index)}
                  textAlign="center"
                  returnKeyType="done"
                />
              ))}
            </View>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleResend}
              disabled={seconds > 0}
            >
              <Text style={styles.resend}>
                {seconds > 0 ? `Resend OTP in ${seconds}` : 'Resend OTP'}
              </Text>
            </TouchableOpacity>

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
              </>
            )}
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
  // Keyboard open: nudge the card up so the Continue button clears the keyboard.
  cardKbOpen: {
    marginTop: hp('-12%'),
  },
  title: {
    fontSize: wp('6%'),
    fontWeight: '800',
    color: TEXT_DARK,
    textAlign: 'center',
    marginBottom: hp('1%')
  },
  subtitle: {
    marginTop: hp('1%'),
    fontSize: wp('4%'),
    color: TEXT_MUTED,
    textAlign: 'center',
  },
  phone: {
    marginTop: hp(0.6),
    fontSize: wp('4.5%'),
    fontWeight: '800',
    color: TEXT_DARK,
    textAlign: 'center',
  },
  otpRow: {
    marginTop: hp(3),
    flexDirection: 'row',
    justifyContent: 'center',
  },
  otpBox: {
    width: wp('12%'),
    height: wp('12%'),
    marginHorizontal: wp(2),
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    fontSize: wp('4.6%'),
    fontWeight: '700',
    color: TEXT_DARK,
  },
  otpBoxFilled: {
    borderColor: PRIMARY,
  },
  // Name step (first-time login).
  nameInput: {
    marginTop: hp(3),
    height: hp('6%'),
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp(5),
    fontSize: wp('4.5%'),
    color: TEXT_DARK,
  },
  resend: {
    marginTop: hp('2%'),
    fontSize: wp('4%'),
    color: TEXT_MUTED,
    textAlign: 'center',
  },
  button: {
    marginTop: hp(2.5),
    backgroundColor: PRIMARY,
    borderRadius: 14,
    height: hp('5.5%'),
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

export default OtpScreen;
