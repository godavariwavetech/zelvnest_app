import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import LinearGradient from '../../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import PauseDelivery from './PauseDelivery';
import ChangeSubscription from './ChangeSubscription';
import DeliveryHistory from './DeliveryHistory';

const backIcon = require('../../assets/icons/back.png');
const waterBottleImage = require('../../assets/waterStore3.png');
const chevronRightIcon = require('../../assets/icons/chevron-right.png');

const TEAL = '#0E7C9D';
const GREEN = '#22C55E';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// 'YYYY-MM-DD' goes through `new Date()` as UTC midnight while the getters read
// local time, so a delivery date rendered on a device west of UTC came out one day
// early. Split the parts by hand to keep the calendar day intact everywhere.
const formatDate = iso => {
  if (!iso) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
  const d = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return `${WEEKDAYS[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]}`;
};

const SubscriptionDetails = ({ navigation, subscription, customer, onPaused, onChanged, onRefresh }) => {
  const insets = useSafeAreaInsets();
  // Pause Next Delivery / Change Subscription / Delivery History sheets.
  const [showPause, setShowPause] = useState(false);
  const [showChange, setShowChange] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  // Next delivery date / status / pause info shown on screen; updated in place
  // after a pause succeeds so the user sees the change without leaving.
  const [nextDelivery, setNextDelivery] = useState(subscription?.nextDelivery || '—');
  const [status, setStatus] = useState(subscription?.status || 'Active');
  const [canPause, setCanPause] = useState(subscription?.canPause ?? true);
  const [pauseUntil, setPauseUntil] = useState(subscription?.pauseUntil || null);
  // Fields updated live after a successful "Change Subscription".
  const [overrides, setOverrides] = useState({});
  const paused = status === 'Paused';

  // Show what the backend returned whenever the row is fetched again; useState above
  // only reads the first one.
  const { nextDelivery: rowNext, status: rowStatus, canPause: rowCanPause, pauseUntil: rowPauseUntil } =
    subscription || {};
  useEffect(() => {
    setNextDelivery(rowNext || '—');
    setStatus(rowStatus || 'Active');
    setCanPause(rowCanPause ?? true);
    setPauseUntil(rowPauseUntil || null);
  }, [rowNext, rowStatus, rowCanPause, rowPauseUntil]);

  // Real subscription passed from the activation/list flow; fall back to
  // placeholders for any missing field so the card always renders. `overrides`
  // reflect an in-session change without needing a refetch.
  const subscriptionData = {
    storeName: subscription?.storeName || 'Water Plant',
    tinType: overrides.tinType ?? (subscription?.tinType || 'Normal Tin'),
    waterType: overrides.waterType ?? (subscription?.waterType || 'Normal Water'),
    deliveryFrequency: overrides.deliveryFrequency ?? (subscription?.deliveryFrequency || 'Daily'),
    deliverySlot: overrides.deliverySlot ?? (subscription?.deliverySlot || 'Morning'),
    price: overrides.price ?? (subscription?.price ?? 60),
  };

  // Identifiers the pause/change APIs need.
  const subscriptionId = subscription?.id;
  const customerId = customer?.customer_id ?? subscription?.customer_id;

  const handlePaused = result => {
    if (result?.next_delivery_date) setNextDelivery(formatDate(result.next_delivery_date));
    if (result?.pause_until) setPauseUntil(formatDate(result.pause_until));
    setStatus('Paused');
    setCanPause(false);
    if (onPaused) onPaused(result);
  };

  const handleChanged = result => {
    setOverrides(o => ({
      ...o,
      tinType: result?.tinType ?? o.tinType,
      waterType: result?.waterType ?? o.waterType,
      deliveryFrequency: result?.deliveryFrequency ?? o.deliveryFrequency,
      deliverySlot: result?.deliverySlot ?? o.deliverySlot,
      price: result?.price ?? o.price,
    }));
    if (onChanged) onChanged(result);
  };

  // Badge colour by status.
  const badgeStyle =
    status === 'Active' ? styles.badgeActive : paused ? styles.badgePaused : styles.badgeInactive;
  const badgeTextStyle =
    status === 'Active' ? styles.activeBadgeText : paused ? styles.badgeTextPaused : styles.badgeTextInactive;

  return (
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
          <TouchableOpacity activeOpacity={0.7} onPress={() => navigation?.goBack()}>
            <Image source={backIcon} style={styles.backIcon} resizeMode="contain" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Subscription Details</Text>
          <View style={{ width: wp('6%') }} />
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Subscription Card */}
        <View style={styles.subscriptionCard}>
          {/* Top Section: Store Info with Badge */}
          <View style={styles.cardTop}>
            <View style={styles.storeInfoLeft}>
              <Image source={waterBottleImage} style={styles.bottleImage} resizeMode="contain" />
              <View style={styles.storeTextSection}>
                <Text style={styles.storeName}>{subscriptionData.storeName}</Text>
                <Text style={styles.storeDesc}>
                  {subscriptionData.tinType} _ {subscriptionData.waterType}
                </Text>
              </View>
            </View>
            <View style={[styles.activeBadge, badgeStyle]}>
              <Text style={[styles.activeBadgeText, badgeTextStyle]}>{status}</Text>
            </View>
          </View>

          {/* Paused notice */}
          {paused && (
            <View style={styles.pausedNote}>
              <Text style={styles.pausedNoteText}>
                ⏸  Paused till {pauseUntil || '—'} · resumes {nextDelivery}
              </Text>
            </View>
          )}

          {/* Divider */}
          <View style={styles.divider} />

          {/* Subscription Details */}
          <View style={styles.detailsSection}>
            {/* Delivery Frequency */}
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Delivery Frequency</Text>
              <Text style={styles.detailValue}>{subscriptionData.deliveryFrequency}</Text>
            </View>

            {/* Delivery Slot */}
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Delivery Slot</Text>
              <Text style={styles.detailValue}>{subscriptionData.deliverySlot}</Text>
            </View>

            {/* Next Delivery */}
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Next Delivery</Text>
              <Text style={styles.detailValue}>{nextDelivery}</Text>
            </View>

            {/* Price */}
            <View style={[styles.detailRow, styles.detailRowLast]}>
              <Text style={styles.detailLabel}>Price per Can</Text>
              <Text style={styles.detailValue}>₹{subscriptionData.price} (COD)</Text>
            </View>
          </View>
        </View>

        {/* Action Items */}
        <TouchableOpacity
          style={[styles.actionItem, !canPause && styles.actionItemDisabled]}
          activeOpacity={0.75}
          disabled={!canPause}
          onPress={() => setShowPause(true)}
        >
          <View style={styles.actionContent}>
            <Text style={styles.actionTitle}>Pause Next Delivery</Text>
            <Text style={styles.actionDesc}>
              {paused
                ? `Already paused till ${pauseUntil || '—'}`
                : canPause
                ? 'Skip before 12 AM on the delivery date'
                : 'Can’t pause — cutoff was 12 AM on the delivery date'}
            </Text>
          </View>
          <Image source={chevronRightIcon} style={styles.chevronIcon} resizeMode="contain" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionItem}
          activeOpacity={0.75}
          onPress={() => setShowChange(true)}
        >
          <View style={styles.actionContent}>
            <Text style={styles.actionTitle}>Change Subscription</Text>
            <Text style={styles.actionDesc}>- Change frequency or slot (Once per month)</Text>
          </View>
          <Image source={chevronRightIcon} style={styles.chevronIcon} resizeMode="contain" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionItem}
          activeOpacity={0.75}
          onPress={() => setShowHistory(true)}
        >
          <View style={styles.actionContent}>
            <Text style={styles.actionTitle}>Delivery History</Text>
            <Text style={styles.actionDesc}>View past deliveries</Text>
          </View>
          <Image source={chevronRightIcon} style={styles.chevronIcon} resizeMode="contain" />
        </TouchableOpacity>
      </ScrollView>

      {/* Pause Next Delivery sheet */}
      <PauseDelivery
        visible={showPause}
        onClose={() => setShowPause(false)}
        nextDelivery={nextDelivery}
        subscriptionId={subscriptionId}
        customerId={customerId}
        onPaused={handlePaused}
        onFailed={onRefresh}
      />

      {/* Change Subscription sheet */}
      <ChangeSubscription
        visible={showChange}
        onClose={() => setShowChange(false)}
        subscription={{
          id: subscriptionId,
          customer_id: customerId,
          tinType: subscriptionData.tinType,
          waterType: subscriptionData.waterType,
          deliveryFrequency: subscriptionData.deliveryFrequency,
          deliverySlot: subscriptionData.deliverySlot,
          price: subscriptionData.price,
        }}
        customer={customer}
        onChanged={handleChanged}
      />

      {/* Delivery History sheet */}
      <DeliveryHistory
        visible={showHistory}
        onClose={() => setShowHistory(false)}
        subscriptionId={subscriptionId}
        customerId={customerId}
      />
    </View>
  );
};

export default SubscriptionDetails;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F8FCFD',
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
    paddingHorizontal: wp('4%'),
    paddingTop: hp('2%'),
    paddingBottom: hp('3%'),
  },

  // ---- Subscription Card ----
  subscriptionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    overflow: 'hidden',
    marginBottom: hp('2.5%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  storeInfoLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bottleImage: {
    width: wp('12%'),
    height: wp('12%'),
    marginRight: 12,
  },
  storeTextSection: {
    flex: 1,
  },
  storeName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 2,
  },
  storeDesc: {
    fontSize: 12,
    fontWeight: '400',
    color: '#9E9E9E',
  },
  activeBadge: {
    backgroundColor: GREEN,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    marginLeft: 10,
  },
  activeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  badgeActive: { backgroundColor: GREEN },
  badgePaused: { backgroundColor: '#FEF3C7' },
  badgeInactive: { backgroundColor: '#E5E7EB' },
  badgeTextPaused: { color: '#B45309' },
  badgeTextInactive: { color: '#6B7280' },

  // ---- Paused notice ----
  pausedNote: {
    backgroundColor: '#FFF7E6',
    marginHorizontal: 14,
    marginBottom: 10,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  pausedNoteText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#B45309',
  },

  // ---- Divider ----
  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
  },

  // ---- Details Section ----
  detailsSection: {
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  detailRowLast: {
    borderBottomWidth: 0,
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#9E9E9E',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1A1A1A',
  },

  // ---- Action Items ----
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    paddingHorizontal: 14,
    marginBottom: hp('1.5%'),
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  actionItemDisabled: {
    opacity: 0.5,
  },
  actionContent: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  actionDesc: {
    fontSize: 12,
    fontWeight: '400',
    color: '#9E9E9E',
    lineHeight: 16,
  },
  chevronIcon: {
    width: wp('4%'),
    height: wp('4%'),
    tintColor: '#D0D0D0',
    marginLeft: 12,
  },
});
