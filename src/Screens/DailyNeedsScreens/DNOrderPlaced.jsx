import React from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const orderPlacedBg = require('../../assets/orderPlacedBg.png');
const orderPlacedIcon = require('../../assets/orderPlacedIcon.png');

const TEAL = '#0E7C9D';

// Order confirmation screen shown after Place Order is tapped in DailyNeedsCart or FoodCart.
// categoryId: 1 = food, 2 = daily essentials/grocery
const DNOrderPlaced = ({ onTrackOrder, onContinueShopping, categoryId = 2 }) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

      {/* Decorative waves, top and bottom */}
      <Image source={orderPlacedBg} style={styles.waveTop} resizeMode="stretch" />
      <Image source={orderPlacedBg} style={styles.waveBottom} resizeMode="stretch" />

      <View style={styles.content}>
        <Image source={orderPlacedIcon} style={styles.icon} resizeMode="contain" />
        <Text style={styles.title}>Order Confirmed!</Text>
        <Text style={styles.subtitle}>
          Thank you! Your order has been placed successfully.
        </Text>
      </View>

      <View style={[styles.actions, { paddingBottom: insets.bottom + 40 }]}>
        <TouchableOpacity style={styles.trackBtn} activeOpacity={0.8} onPress={onTrackOrder}>
          <Text style={styles.trackBtnText}>Track order</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.continueBtn} activeOpacity={0.9} onPress={onContinueShopping}>
          <Text style={styles.continueBtnText}>Continue Shopping</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default DNOrderPlaced;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  waveTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    // width: '100%',
    height: hp('30%'),
    width: wp('100%'),
    // aspectRatio: 1572 / 360,
    transform: [{ scaleY: -1 }],
  },
  waveBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    width: '100%',
    height: hp('20%'),
    width: wp('100%'),
    // aspectRatio: 1572 / 360,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: wp('10%'),
    marginTop: -hp('30%'),
  },
  icon: {
    width: wp('55%'),
    height: wp('55%'),
    marginBottom: hp('1%'),
  },
  title: {
    fontSize: wp('9%'),
    fontWeight: '800',
    color: '#0E1B2A',
    textAlign: 'center',
    marginBottom: hp('1.5%'),
  },
  subtitle: {
    fontSize: wp('4.6%'),
    fontWeight: '600',
    color: '#7A8699',
    textAlign: 'center',
    lineHeight: wp('6.5%'),
  },
  actions: {
    position: 'absolute',
    bottom: hp('20%'),
    left: 0,
    right: 0,
    paddingHorizontal: wp('5%'),
  },
  trackBtn: {
    borderWidth: 1.5,
    borderColor: '#9BD6E6',
    backgroundColor: '#E8F6FA',
    borderRadius: 20,
    paddingVertical: hp('1.4%'),
    alignItems: 'center',
    marginBottom: hp('1.6%'),
  },
  trackBtnText: {
    fontSize: wp('4.6%'),
    fontWeight: '700',
    color: '#1A1A1A',
  },
  continueBtn: {
    backgroundColor: TEAL,
    borderRadius: 20,
    paddingVertical: hp('1.4%'),
    alignItems: 'center',
  },
  continueBtnText: {
    fontSize: wp('4.6%'),
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
