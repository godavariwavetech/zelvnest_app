import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Image
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import LinearGradient from '../../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const backIcon = require('../../assets/icons/back.png');
import ScreenHeader from '../../components/ScreenHeader';

const TEAL = '#0E7C9D';

// Static contact channels. Each row is tappable (call / mail / whatsapp).
const CONTACTS = [
  {
    id: 'call',
    icon: '📞',
    label: 'Call Us',
    value: '+91 91827 33886',
    url: 'tel:+919182733886',
  },
  // {
  //   id: 'email',
  //   icon: '✉️',
  //   label: 'Email Us',
  //   value: 'support@zelvnest.com',
  //   url: 'mailto:support@zelvnest.com',
  // },
  {
    id: 'whatsapp',
    icon: '💬',
    label: 'WhatsApp',
    value: '+91 91827 33886',
    url: 'https://wa.me/919182733886',
  },
];

// Static FAQs.
const FAQS = [
  {
    q: 'How do I track my order?',
    a: 'Open the Orders tab to see the live status of each order, from confirmation to delivery.',
  },
  {
    q: 'What are the delivery hours?',
    a: 'We deliver every day from 7:00 AM to 10:00 PM within our serviceable areas.',
  },
  {
    q: 'How do I cancel an order?',
    a: 'You can cancel an order from the Orders tab before it is packed. Once packed, contact support for help.',
  },
  {
    q: 'When will I get my refund?',
    a: 'Approved refunds are credited back to your original payment method within 3–5 business days.',
  },
];

const HelpSupport = ({ onBack }) => {
  const insets = useSafeAreaInsets();
  const open = url => Linking.openURL(url).catch(() => {});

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
            Help & Support
          </Text>
        </View>
      </LinearGradient>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.intro}>
          We're here to help. Reach our support team through any of the options below.
        </Text>

        {/* Contact channels */}
        <View style={styles.card}>
          {CONTACTS.map((c, i) => (
            <TouchableOpacity
              key={c.id}
              style={[styles.contactRow, i < CONTACTS.length - 1 && styles.rowDivider]}
              activeOpacity={0.7}
              onPress={() => open(c.url)}
            >
              <Text style={styles.contactIcon}>{c.icon}</Text>
              <View style={styles.contactInfo}>
                <Text style={styles.contactLabel}>{c.label}</Text>
                <Text style={styles.contactValue}>{c.value}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Support hours */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Support Hours</Text>
          <Text style={styles.paragraph}>Monday – Sunday</Text>
          <Text style={styles.paragraph}>7:00 AM – 10:00 PM</Text>
        </View>

        {/* FAQs */}
        <Text style={styles.groupTitle}>Frequently Asked Questions</Text>
        {FAQS.map((f, i) => (
          <View key={i} style={styles.card}>
            <Text style={styles.faqQ}>{f.q}</Text>
            <Text style={styles.faqA}>{f.a}</Text>
          </View>
        ))}

        <Text style={styles.footer}>Zel V Nest • We usually reply within a few minutes.</Text>
      </ScrollView>
    </View>
  );
};

export default HelpSupport;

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
    tintColor: TEAL,
  },
  headerTitle: {
    flex: 1,
    fontSize: wp('5%'),
    fontWeight: '700',
    color: TEAL,
    marginLeft: 14,
  },
  content: { padding: wp('4%'), paddingBottom: hp('4%') },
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
    marginBottom: hp('1.6%'),
    borderWidth: 1,
    borderColor: '#E6F0F3',
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp('1.4%'),
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEF4F6',
  },
  contactIcon: {
    fontSize: wp('6%'),
    marginRight: wp('3.5%'),
  },
  contactInfo: { flex: 1 },
  contactLabel: {
    fontSize: wp('3.9%'),
    fontWeight: '700',
    color: '#1A2A2E',
  },
  contactValue: {
    fontSize: wp('3.5%'),
    color: TEAL,
    marginTop: 2,
  },
  chevron: {
    fontSize: wp('6%'),
    color: '#9FB4BA',
  },
  sectionTitle: {
    fontSize: wp('4%'),
    fontWeight: '700',
    color: TEAL,
    marginBottom: hp('0.8%'),
  },
  paragraph: {
    fontSize: wp('3.6%'),
    color: '#4A5A5F',
    lineHeight: wp('5.4%'),
  },
  groupTitle: {
    fontSize: wp('4.2%'),
    fontWeight: '800',
    color: '#1A2A2E',
    marginTop: hp('0.6%'),
    marginBottom: hp('1.2%'),
  },
  faqQ: {
    fontSize: wp('3.8%'),
    fontWeight: '700',
    color: '#1A2A2E',
    marginBottom: hp('0.6%'),
  },
  faqA: {
    fontSize: wp('3.5%'),
    color: '#5A6A6F',
    lineHeight: wp('5.2%'),
  },
  footer: {
    fontSize: wp('3.2%'),
    color: '#9FB4BA',
    textAlign: 'center',
    marginTop: hp('1%'),
  },
});
