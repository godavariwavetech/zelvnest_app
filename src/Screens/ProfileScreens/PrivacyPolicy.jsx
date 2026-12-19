import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import LinearGradient from '../../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const backIcon = require('../../assets/icons/back.png');
import ScreenHeader from '../../components/ScreenHeader';

const TEAL = '#0E7C9D';

const SECTIONS = [
  {
    title: '1. Information We Collect',
    body: 'We collect the details you provide — such as your name, mobile number, email and delivery addresses — along with your order history and app usage data needed to run our services.',
  },
  {
    title: '2. How We Use Your Information',
    body: 'Your information is used to process and deliver orders, provide support, send order updates, improve the app, and share relevant offers. We do not sell your personal data.',
  },
  {
    title: '3. Location Data',
    body: 'With your permission, we use your location to show nearby stores, estimate delivery times and set your delivery address accurately. You can manage location access from your device settings.',
  },
  {
    title: '4. Sharing Your Information',
    body: 'We share only the information necessary to fulfil your order — for example, your name, address and contact number with the store and delivery partner handling your order.',
  },
  {
    title: '5. Data Security',
    body: 'We use reasonable technical and organisational measures to protect your information. However, no method of transmission or storage is completely secure.',
  },
  {
    title: '6. Your Rights',
    body: 'You can view and update your profile details in the app at any time. You may request deletion of your account by contacting our support team.',
  },
  {
    title: '7. Cookies & Analytics',
    body: 'We use standard analytics to understand how the app is used so we can improve performance and features. This data is handled in aggregate wherever possible.',
  },
  {
    title: '8. Changes to This Policy',
    body: 'We may update this Privacy Policy periodically. Any changes will be reflected here, and continued use of the app indicates your acceptance of the updated policy.',
  },
  {
    title: '9. Contact Us',
    body: 'If you have questions about this policy or your data, email us at privacy@zelvnest.com.',
  },
];

const PrivacyPolicy = ({ onBack }) => {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <LinearGradient
        colors={['#bdeefa', '#26afd1']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.topGradient, { paddingTop: insets.top + 8 }]}
      >
        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.7} onPress={onBack}>
            <Image source={backIcon} style={styles.backArrow} resizeMode="contain" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Privacy Policy
          </Text>
        </View>
      </LinearGradient>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.updated}>Last updated: 13 November 2026</Text>
      <Text style={styles.intro}>
        Your privacy matters to us. This policy explains what we collect and how we use it.
      </Text>

      {SECTIONS.map((s, i) => (
        <View key={i} style={styles.card}>
          <Text style={styles.sectionTitle}>{s.title}</Text>
          <Text style={styles.paragraph}>{s.body}</Text>
        </View>
      ))}
    </ScrollView>
    </View>
  );
};

export default PrivacyPolicy;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4FBFD' },
  topGradient: {
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    paddingBottom: hp('3%'),
    paddingTop: hp('2%'),
  },
  backArrow: {
    height: wp('5%'),
    width: wp('8%'),
    tintColor: '#0E7C9D',
  },
  headerTitle: {
    flex: 1,
    fontSize: wp('5%'),
    fontWeight: '700',
    color: '#0E7C9D',
    marginLeft: 14,
  },
  content: { padding: wp('4%'), paddingBottom: hp('4%') },
  updated: {
    fontSize: wp('3.2%'),
    color: '#9FB4BA',
    marginBottom: hp('0.6%'),
  },
  intro: {
    fontSize: wp('3.7%'),
    color: '#4A5A5F',
    lineHeight: wp('5.4%'),
    marginBottom: hp('1.6%'),
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: wp('4%'),
    marginBottom: hp('1.4%'),
    borderWidth: 1,
    borderColor: '#E6F0F3',
  },
  sectionTitle: {
    fontSize: wp('3.9%'),
    fontWeight: '700',
    color: TEAL,
    marginBottom: hp('0.7%'),
  },
  paragraph: {
    fontSize: wp('3.5%'),
    color: '#4A5A5F',
    lineHeight: wp('5.3%'),
  },
});
