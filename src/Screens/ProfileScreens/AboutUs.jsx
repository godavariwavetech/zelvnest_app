import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import ScreenHeader from '../../components/ScreenHeader';

const TEAL = '#0E7C9D';

const OFFERINGS = [
  { icon: '🛒', title: 'Daily Essentials', text: 'Groceries, vegetables, meat and water delivered to your door.' },
  { icon: '🍽️', title: 'Food & Treats', text: 'Fresh meals, bakery and sweets from local restaurants and stores.' },
  { icon: '⚡', title: 'Fast Delivery', text: 'Quick delivery from shops near you within our serviceable areas.' },
  { icon: '💳', title: 'Easy Payments', text: 'Simple, secure checkout with transparent pricing and offers.' },
];

const AboutUs = ({ onBack }) => (
  <View style={styles.root}>
    <ScreenHeader title="About Us" onBack={onBack} />
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* Brand */}
      <View style={styles.brandCard}>
        <Text style={styles.brandName}>
          Zel<Text style={{ color: '#2E8B4A' }}> V </Text>Nest
        </Text>
        <Text style={styles.tagline}>Your neighbourhood delivered.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Who We Are</Text>
        <Text style={styles.paragraph}>
          Zel V Nest is a hyperlocal delivery app that brings daily essentials and freshly
          prepared food from trusted neighbourhood shops straight to your home. We partner
          with local grocery stores, restaurants and bakeries to make everyday shopping
          simple, fast and reliable.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Our Mission</Text>
        <Text style={styles.paragraph}>
          To empower local businesses and give every customer a convenient, dependable way
          to get the things they need — all from one app, delivered with care.
        </Text>
      </View>

      <Text style={styles.groupTitle}>What We Offer</Text>
      {OFFERINGS.map((o, i) => (
        <View key={i} style={[styles.card, styles.offerRow]}>
          <Text style={styles.offerIcon}>{o.icon}</Text>
          <View style={styles.offerInfo}>
            <Text style={styles.offerTitle}>{o.title}</Text>
            <Text style={styles.offerText}>{o.text}</Text>
          </View>
        </View>
      ))}

      <View style={styles.metaCard}>
        <Text style={styles.metaText}>App Version 1.0.0</Text>
        <Text style={styles.metaText}>Made with ❤️ in Rajahmundry, India</Text>
        <Text style={styles.metaText}>© 2026 Zel V Nest. All rights reserved.</Text>
      </View>
    </ScrollView>
  </View>
);

export default AboutUs;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4FBFD' },
  content: { padding: wp('4%'), paddingBottom: hp('4%') },
  brandCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: hp('3%'),
    alignItems: 'center',
    marginBottom: hp('1.8%'),
    borderWidth: 1,
    borderColor: '#E6F0F3',
  },
  brandName: {
    fontSize: wp('8%'),
    fontWeight: '800',
    color: TEAL,
    letterSpacing: 0.5,
  },
  tagline: {
    fontSize: wp('3.6%'),
    color: '#6A7A7F',
    marginTop: hp('0.6%'),
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: wp('4%'),
    marginBottom: hp('1.6%'),
    borderWidth: 1,
    borderColor: '#E6F0F3',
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
  offerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  offerIcon: {
    fontSize: wp('7%'),
    marginRight: wp('3.5%'),
  },
  offerInfo: { flex: 1 },
  offerTitle: {
    fontSize: wp('3.9%'),
    fontWeight: '700',
    color: '#1A2A2E',
  },
  offerText: {
    fontSize: wp('3.4%'),
    color: '#5A6A6F',
    marginTop: 2,
    lineHeight: wp('5%'),
  },
  metaCard: {
    alignItems: 'center',
    marginTop: hp('1%'),
  },
  metaText: {
    fontSize: wp('3.2%'),
    color: '#9FB4BA',
    marginTop: 3,
  },
});
