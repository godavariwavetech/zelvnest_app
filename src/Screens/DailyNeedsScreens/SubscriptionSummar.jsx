import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  StatusBar,
  Alert,
} from 'react-native';
import LinearGradient from '../../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import SubscriptionActivated from './SubscriptionActivated';
import { createSubscription } from '../../api/subscription';
import { loadSession } from '../../utils/session';

const backIcon = require('../../assets/icons/back.png');
const storeIcon = require('../../assets/icons/store.png');
const tinIcon = require('../../assets/icons/waterDrop.png');
const frequencyIcon = require('../../assets/icons/calender.png');
const slotIcon = require('../../assets/icons/calender.png');
const locationIcon = require('../../assets/profileIcons/location.png');

const TEAL = '#0E7C9D';

// Format a Date as e.g. "Wed, 12 Nov" without relying on Intl (Hermes-safe).
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const formatDate = d =>
  `${WEEKDAYS[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]}`;

// Alert for a failed create, by the err.kind createSubscription throws.
const createFailureAlert = err => {
  switch (err.kind) {
    case 'not_applicable':
      return ['Subscription Not Available', err.message];
    case 'validation':
      return ['Could not create subscription', err.message];
    case 'network':
      return ['No connection', 'Please check your internet connection and try again.'];
    default:
      return ['Something went wrong', 'We could not create your subscription right now. Please try again later.'];
  }
};

const SubscriptionSummary = ({ visible, onClose, data, onConfirm, customer }) => {
  const insets = useSafeAreaInsets();
  const [activatedModal, setActivatedModal] = useState(false);
  const [placing, setPlacing] = useState(false);
  // What was confirmed. The screen behind resets its selection once the
  // subscription exists, which would otherwise change the price shown next.
  const [activated, setActivated] = useState(null);

  // Extract data from passed props
  const storeName = data?.storeName || 'Water Plant';
  const storeArea = data?.storeArea || 'Locality';
  const tinType = data?.tinType || 'Normal Tin';
  // No fallback: substituting 'Normal Water' here silently wrote the wrong water type
  // into subscription_order_list_t for every Cooling Water tin. WaterTins blocks the
  // flow before this point when the field is missing.
  const waterType = data?.waterType || null;
  const deliveryFrequency = data?.deliveryFrequency || 'Daily';
  // No made-up fallbacks: these are saved with the subscription.
  const deliverySlot = data?.deliverySlot || null;
  const deliveryAddress = data?.deliveryAddress || null;
  const price = data?.price || 60;
  const measurement = data?.measurement || 'Normal';

  // The real subscription the user configured, shown on "View My Subscription".
  // First delivery is the next day (water is booked at least a day in advance).
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const subscriptionDetails = {
    storeName,
    storeArea,
    tinType,
    waterType,
    deliveryFrequency,
    deliverySlot,
    deliveryAddress,
    price,
    measurement,
    nextDelivery: formatDate(tomorrow),
    status: 'Active',
  };

  // Confirm: persist the subscription in the backend (/subscription_order_placed),
  // then show the activation screen. The create needs the logged-in customer_id
  // (from the saved session) plus the item/timeline ids threaded in via `data`.
  const handleConfirm = async () => {
    if (placing) return;
    if (!deliveryAddress) {
      Alert.alert('Add a delivery address', 'Choose your delivery address in Profile → Address, then try again.');
      return;
    }
    if (!deliverySlot) {
      Alert.alert('No delivery slot available', 'There are no delivery slots for this store right now. Please try again later.');
      return;
    }
    setPlacing(true);
    let created = null;
    let reason = '';
    let failure = null;
    try {
      // Prefer the live logged-in customer (same object the My Subscription list
      // reads with) so the subscription is always saved under the right id;
      // fall back to the persisted session if the prop wasn't threaded through.
      let customerId = customer?.customer_id;
      if (!customerId) {
        const session = await loadSession();
        customerId = session?.customer?.customer_id;
      }
      if (!customerId) reason = "you're not logged in";
      else if (!data?.itemId) reason = 'the water item is missing';
      else if (!data?.timelineId) reason = 'the delivery frequency is missing';
      else {
        created = await createSubscription({
          customer_id: customerId,
          item_id: data.itemId,
          timeline_id: data.timelineId,
          tin_type: tinType,
          water_type: waterType,
          delivery_slot: deliverySlot,
          delivery_address: deliveryAddress,
          item_price: price,
          actualitem_price: data?.actualPrice || price,
          sub_item_count: 1,
        });
      }
    } catch (e) {
      reason = e.message;
      failure = createFailureAlert(e);
    }
    setPlacing(false);

    if (created) {
      // Persisted — show activation with the real backend dates when available.
      setActivated({ ...subscriptionDetails });
      if (onConfirm) onConfirm({ ...subscriptionDetails });
      setActivatedModal(true);
    } else {
      console.log('[SubscriptionSummary] create failed:', reason, {
        itemId: data?.itemId,
        timelineId: data?.timelineId,
      });
      const [title, message] = failure || ['Could not create subscription', `Please try again — ${reason}.`];
      Alert.alert(title, message);
    }
  };

  return (
    <>
      <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

        {/* Header */}
        <LinearGradient
          colors={['#0E9DC9', '#089AB8']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <View style={[styles.headerContent, { paddingTop: insets.top + 12 }]}>
            <TouchableOpacity activeOpacity={0.7} onPress={onClose}>
              <Image source={backIcon} style={styles.backIcon} resizeMode="contain" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Subscription Summary</Text>
            <View style={{ width: wp('6%') }} />
          </View>
        </LinearGradient>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Summary Card */}
          <View style={styles.summaryCard}>
            {/* Store Section */}
            <View style={[styles.summarySection, {backgroundColor: '#DDF6F8'}]}>
              <View style={styles.sectionHeader}>
                <View style={styles.iconContainer}>
                  <Image source={storeIcon} style={styles.sectionIcon} resizeMode="contain" />
                </View>
                <View style={styles.sectionContent}>
                  <Text style={styles.storeName}>{storeName}</Text>
                  <Text style={styles.storeArea}>{storeArea}</Text>
                </View>
              </View>
            </View>

            {/* Divider */}
            <View style={styles.divider} />

            {/* Tin Type Section */}
            <View style={styles.summarySection}>
              <Text style={styles.sectionLabel}>Tin Type</Text>
              <View style={styles.sectionBody}>
                <View style={styles.iconContainer}>
                  <Image source={tinIcon} style={styles.sectionIcon} resizeMode="contain" />
                </View>
                <Text style={styles.sectionValue}>{tinType}</Text>
              </View>
            </View>

            {/* Divider */}
            <View style={styles.divider} />

            {/* Water Type Section */}
            <View style={styles.summarySection}>
              <Text style={styles.sectionLabel}>Water Type</Text>
              <View style={styles.sectionBody}>
                <View style={styles.iconContainer}>
                  <Image source={tinIcon} style={styles.sectionIcon} resizeMode="contain" />
                </View>
                <Text style={styles.sectionValue}>{waterType || '—'}</Text>
              </View>
            </View>

            {/* Divider */}
            <View style={styles.divider} />

            {/* Delivery Frequency Section */}
            <View style={styles.summarySection}>
              <Text style={styles.sectionLabel}>Delivery Frequency</Text>
              <View style={styles.sectionBody}>
                <View style={styles.iconContainer}>
                  <Image source={frequencyIcon} style={styles.sectionIcon} resizeMode="contain" />
                </View>
                <Text style={styles.sectionValue}>{deliveryFrequency}</Text>
              </View>
            </View>

            {/* Divider */}
            <View style={styles.divider} />

            {/* Delivery Slot Section */}
            <View style={styles.summarySection}>
              <Text style={styles.sectionLabel}>Delivery Slot</Text>
              <View style={styles.sectionBody}>
                <View style={styles.iconContainer}>
                  <Image source={slotIcon} style={styles.sectionIcon} resizeMode="contain" />
                </View>
                <Text style={styles.sectionValue}>{deliverySlot || 'No slot available'}</Text>
              </View>
            </View>

            {/* Divider */}
            <View style={styles.divider} />

            {/* Delivery Address Section */}
            <View style={styles.summarySection}>
              <Text style={styles.sectionLabel}>Delivery Address</Text>
              <View style={styles.sectionBody}>
                <View style={styles.iconContainer}>
                  <Image source={locationIcon} style={styles.sectionIcon} resizeMode="contain" />
                </View>
                <Text style={styles.sectionValue}>{deliveryAddress || 'No address selected'}</Text>
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Bottom Bar */}
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.priceSection}>
            <Text style={styles.priceValue}>₹{price}/Can</Text>
            <Text style={styles.priceMeasurement}>({measurement})</Text>
          </View>
          <TouchableOpacity
            style={styles.confirmBtn}
            activeOpacity={0.85}
            disabled={placing}
            onPress={handleConfirm}
          >
            <Text style={styles.confirmBtnText}>
              {placing ? 'Please wait…' : 'Confirm Subscription'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
      </Modal>

      {/* Subscription Activated Modal */}
      <SubscriptionActivated
        visible={activatedModal}
        subscription={activated || subscriptionDetails}
        onClose={() => {
          setActivatedModal(false);
          onClose();
        }}
        onViewSubscription={() => {
          setActivatedModal(false);
          onClose();
          // Navigate to subscription details screen (optional)
        }}
        onBackToHome={() => {
          setActivatedModal(false);
          onClose();
          // Navigate to home screen
        }}
      />
    </>
  );
};

export default SubscriptionSummary;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // ---- Header ----
  header: {
    paddingBottom: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 5,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
  },
  backIcon: {
    width: wp('4.5%'),
    height: wp('4.5%'),
    tintColor: '#1A1A1A',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1A1A1A',
    flex: 1,
    textAlign: 'center',
  },

  // ---- Scroll ----
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: hp('12%'),
  },

  // ---- Summary Card ----
  summaryCard: {
    marginHorizontal: wp('4%'),
    marginTop: hp('2.5%'),
    marginBottom: hp('2%'),
    backgroundColor: '#ffffffff',
    borderRadius: 25,
    borderWidth: 1,
    borderColor: TEAL,
    overflow: 'hidden',
  },

  // ---- Summary Section ----
  summarySection: {
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  sectionBody: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9E9E9E',
    marginBottom: 4,
  },
  sectionContent: {
    flex: 1,
    marginLeft: 12,
  },
  storeName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 2,
  },
  storeArea: {
    fontSize: 12,
    fontWeight: '400',
    color: '#9E9E9E',
  },
  sectionValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginLeft: 12,
    flex: 1,
  },
  iconContainer: {
    width: wp('8%'),
    height: wp('8%'),
    borderRadius: wp('8%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionIcon: {
    width: wp('4%'),
    height: wp('4%'),
    tintColor: TEAL,
  },

  // ---- Divider ----
  divider: {
    height: 1,
    backgroundColor: 'rgba(201, 201, 201, 0.5)',
    marginHorizontal: 0,
  },

  // ---- Bottom Bar ----
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp('5%'),
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceSection: {
    justifyContent: 'flex-start',
  },
  priceValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  priceMeasurement: {
    fontSize: 12,
    fontWeight: '500',
    color: '#9E9E9E',
    marginTop: 2,
  },
  confirmBtn: {
    backgroundColor: TEAL,
    borderRadius: 12,
    paddingVertical: hp('1.8%'),
    paddingHorizontal: wp('8%'),
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },
});
