import React from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Modal,
  StatusBar,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import SubscriptionDetails from './SubscriptionDetails';

const subscriptionActivatedImage = require('../../assets/subscriptionActivated.png');
const orderPlacedBg = require('../../assets/orderPlacedBg.png');

const TEAL = '#0E7C9D';

const SubscriptionActivated = ({ visible, subscription, onClose, onViewSubscription, onBackToHome }) => {
  const [showMySubscription, setShowMySubscription] = React.useState(false);
  return (
    <>
      <Modal visible={visible} animationType="fade" transparent={false} statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

        {/* Background Waves */}
        <Image
          source={orderPlacedBg}
          style={styles.topWave}
          resizeMode="cover"
        />
        <Image
          source={orderPlacedBg}
          style={styles.bottomWave}
          resizeMode="cover"
        />

        {/* Content Container */}
        <View style={styles.contentContainer}>
          {/* Success Image */}
          <View style={styles.iconContainer}>
            <Image
              source={subscriptionActivatedImage}
              style={styles.successImage}
              resizeMode="contain"
            />
          </View>

          {/* Success Title */}
          <Text style={styles.title}>Subscription Activated!</Text>

          {/* Success Message */}
          <Text style={styles.message}>
            Your water delivery subscription has been started successfully.
          </Text>

          {/* Buttons Container */}
          <View style={styles.buttonsContainer}>
            {/* View My Subscription Button */}
            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.85}
              onPress={() => {
                setShowMySubscription(true);
              }}
            >
              <Text style={styles.primaryBtnText}>View My Subscription</Text>
            </TouchableOpacity>

            {/* Back to Home Link */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onBackToHome}
            >
              <Text style={styles.secondaryBtnText}>Back to home</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
      </Modal>

      {/* My Subscription Modal */}
      <Modal
        visible={showMySubscription}
        animationType="slide"
        onRequestClose={() => setShowMySubscription(false)}
        statusBarTranslucent
      >
        <SubscriptionDetails
          subscription={subscription}
          navigation={{
            goBack: () => setShowMySubscription(false),
          }}
        />
      </Modal>
    </>
  );
};

export default SubscriptionActivated;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F8FCFD',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ---- Background Waves ----
  topWave: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: hp('15%'),
    width: wp('100%'),
    opacity: 0.8,
    transform: [{ scaleY: -1 }],
  },
  bottomWave: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: hp('15%'),
    width: wp('100%'),
    opacity: 0.8,
    // transform: [{ scaleY: -1 }],
  },

  // ---- Content ----
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: wp('6%'),
    zIndex: 10,
  },

  // ---- Icon Container ----
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: hp('4%'),
  },
  successImage: {
    width: wp('55%'),
    height: wp('55%'),
  },

  // ---- Text ----
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1A1A1A',
    marginBottom: hp('1.5%'),
    textAlign: 'center',
  },
  message: {
    fontSize: 16,
    fontWeight: '400',
    color: '#9E9E9E',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: hp('5%'),
    paddingHorizontal: wp('4%'),
  },

  // ---- Buttons ----
  buttonsContainer: {
    width: '100%',
    paddingHorizontal: wp('6%'),
  },
  primaryBtn: {
    backgroundColor: TEAL,
    width: wp('80%'),
    borderRadius: 12,
    paddingVertical: hp('1.8%'),
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: hp('2%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#B0B0B0',
    textAlign: 'center',
    textDecorationLine: 'underline',
    paddingVertical: hp('1.5%'),
  },
});
