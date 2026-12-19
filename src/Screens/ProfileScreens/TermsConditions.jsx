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
    title: '1. Acceptance of Terms',
    body: 'By creating an account or placing an order on Zel V Nest, you agree to these Terms & Conditions. If you do not agree, please do not use the app.',
  },
  {
    title: '2. Your Account',
    body: 'You are responsible for keeping your login details and registered mobile number secure. You must provide accurate information and are responsible for all activity under your account.',
  },
  {
    title: '3. Orders & Payments',
    body: 'All orders are subject to acceptance and product availability at the selected store. Prices, taxes and delivery charges are shown before you confirm an order. Payment must be completed through the methods offered in the app.',
  },
  {
    title: '4. Delivery',
    body: 'We deliver only within our serviceable areas and during our stated delivery hours. Estimated delivery times are indicative and may vary due to demand, weather or traffic.',
  },
  {
    title: '5. Cancellations & Refunds',
    body: 'You may cancel an order before it is packed by the store. Once packed or out for delivery, cancellation may not be possible. Eligible refunds are processed to your original payment method within 3–5 business days.',
  },
  {
    title: '6. Pricing & Offers',
    body: 'Prices and promotional offers may change at any time. In the event of a pricing error, we reserve the right to cancel the affected order and issue a full refund.',
  },
  {
    title: '7. Prohibited Use',
    body: 'You agree not to misuse the app, place fraudulent orders, or interfere with its normal operation. We may suspend or terminate accounts that violate these terms.',
  },
  {
    title: '8. Limitation of Liability',
    body: 'Zel V Nest acts as a platform connecting you with local stores. We are not liable for indirect or incidental damages beyond the value of the order in question, to the extent permitted by law.',
  },
  {
    title: '9. Changes to These Terms',
    body: 'We may update these Terms & Conditions from time to time. Continued use of the app after changes are posted constitutes your acceptance of the updated terms.',
  },
  {
    title: '10. Contact Us',
    body: 'For any questions about these terms, contact us at support@zelvnest.com.',
  },
];

const TermsConditions = ({ onBack }) => {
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
            Terms & Conditions
          </Text>
        </View>
      </LinearGradient>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.updated}>Last updated: 13 November 2026</Text>
      <Text style={styles.intro}>
        Please read these terms carefully before using the Zel V Nest app and services.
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

export default TermsConditions;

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
