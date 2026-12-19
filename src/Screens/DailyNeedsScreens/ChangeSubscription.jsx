import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  StatusBar,
  ActivityIndicator,
  Alert,
} from 'react-native';
import LinearGradient from '../../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { getSubscriptionTimeline, getSubscriptionSlots, changeSubscription } from '../../api/subscription';
import { DEFAULT_LOCATION_ID } from '../../api/config';
import { LoadingState, ErrorState } from '../../components/DataState';

const backIcon = require('../../assets/icons/back.png');
const chevronDownIcon = require('../../assets/icons/chevronDown.png');
const bottleImage = require('../../assets/waterStore3.png');

const TEAL = '#0E7C9D';

// Tin types, water types and delivery slots all come from
// /get_subscription_slots for this location. The helpers below are PRESENTATION
// only — they turn a backend value into the label the design shows.
const tinLabelOf = key => `${key} Tin`;
const slotLabelOf = value => (/^\s*\d{1,2}(:\d{2})?\s*PM/i.test(String(value)) ? 'Evening' : 'Morning');
// The design shows an en-dash; the backend expects the hyphen form it sent us.
const slotTimeOf = value => String(value).replace(/\s*-\s*/, ' – ');

// BACKEND GAP: /get_subscription_slots returns tin_types and water_types but no
// per-(tin, water) price, and no other public_app route exposes one. This matrix
// is the last piece of hardcoded business data in the subscription flow and is
// submitted to /change_subscription as item_price. It must be replaced with a
// backend-provided price before this screen can be called fully live — see the
// integration report. Left in place because sending 0 would corrupt real
// subscriptions.
const TIN_PRICES = {
  Normal: { 'Normal Water': 50, 'Cooling Water': 60 },
  Premium: { 'Normal Water': 70, 'Cooling Water': 80 },
};

// Normalise an incoming tin/slot value to our keys.
const tinKeyOf = tin => (String(tin || '').toLowerCase().includes('premium') ? 'Premium' : 'Normal');

const ChangeSubscription = ({ visible, onClose, subscription, customer, onChanged }) => {
  const insets = useSafeAreaInsets();

  const [tinKey, setTinKey] = useState('Normal');
  const [waterType, setWaterType] = useState('Normal Water');
  const [slotValue, setSlotValue] = useState(null);
  const [timelines, setTimelines] = useState([]);
  const [timelineId, setTimelineId] = useState(null);
  const [freqOpen, setFreqOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  // Live option set from /get_subscription_slots. null = still loading.
  const [options, setOptions] = useState(null);
  const [optionsError, setOptionsError] = useState(false);
  const [optionsKey, setOptionsKey] = useState(0);

  const subscriptionId = subscription?.id;
  const customerId = customer?.customer_id ?? subscription?.customer_id;
  // Plain values: `subscription` is a new object on every parent render, and depending
  // on it would reset the customer's choices while the sheet is open.
  const {
    tinType: currentTin,
    waterType: currentWater,
    deliverySlot: currentSlot,
    deliveryFrequency: currentFrequency,
    location_id: locationId,
  } = subscription || {};

  // Seed the selections from the current subscription whenever the sheet opens.
  useEffect(() => {
    if (!visible) return undefined;
    setTinKey(tinKeyOf(currentTin));
    setSlotValue(currentSlot || null);
    setFreqOpen(false);

    let cancelled = false;
    getSubscriptionTimeline()
      .then(list => {
        if (cancelled) return;
        setTimelines(list);
        const match = list.find(t => t.timeline === currentFrequency);
        setTimelineId((match || list[0])?.id ?? null);
      })
      .catch(e => console.log('[ChangeSubscription] getSubscriptionTimeline error:', e.message));
    return () => {
      cancelled = true;
    };
  }, [visible, subscriptionId, currentTin, currentSlot, currentFrequency]);

  // Tin / water / slot choices for this location, from the backend.
  useEffect(() => {
    if (!visible) return undefined;
    let cancelled = false;
    setOptions(null);
    setOptionsError(false);
    getSubscriptionSlots(locationId || DEFAULT_LOCATION_ID, currentSlot)
      .then(cfg => {
        if (cancelled) return;
        if (!cfg) {
          setOptionsError(true);
          return;
        }
        setOptions(cfg);
        // Keep the current subscription's water type when the backend still
        // offers it, else take the first option it does offer.
        setWaterType(prev =>
          cfg.waterTypes.includes(currentWater)
            ? currentWater
            : cfg.waterTypes.includes(prev)
            ? prev
            : cfg.waterTypes[0] || '',
        );
      })
      .catch(e => {
        console.log('[ChangeSubscription] getSubscriptionSlots error:', e.message);
        if (!cancelled) setOptionsError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, subscriptionId, currentWater, currentSlot, locationId, optionsKey]);

  const tinTypes = options?.tinTypes || [];
  const waterTypes = options?.waterTypes || [];
  const slots = options?.slots || [];

  const selectedTimeline = timelines.find(t => t.id === timelineId);
  // The plan the customer already has keeps its own price; the backend does the same.
  const priceOf = (tin, water) =>
    tin === tinKeyOf(currentTin) && water === currentWater && Number(subscription?.price) > 0
      ? Number(subscription.price)
      : TIN_PRICES[tin]?.[water] ?? 0;
  const price = priceOf(tinKey, waterType);

  const handleUpdate = async () => {
    if (loading) return;
    if (!subscriptionId || !customerId) {
      Alert.alert('Unavailable', 'This subscription cannot be changed right now.');
      return;
    }
    if (!timelineId) {
      Alert.alert('Select frequency', 'Please choose a delivery frequency.');
      return;
    }
    if (!slots.includes(slotValue)) {
      Alert.alert('Select delivery slot', 'Please choose an available delivery slot.');
      return;
    }
    setLoading(true);
    try {
      const result = await changeSubscription({
        customerId,
        id: subscriptionId,
        tinType: tinKey,
        waterType,
        timelineId,
        deliverySlot: slotValue,
        itemPrice: price,
      });
      if (onChanged) {
        onChanged({
          ...result,
          tinType: `${tinKey} Tin`,
          waterType,
          deliveryFrequency: result?.subscription_type || selectedTimeline?.timeline,
          deliverySlot: slotValue,
          price,
        });
      }
      Alert.alert('Subscription Updated', 'Your subscription changes have been saved.');
      onClose && onClose();
    } catch (e) {
      Alert.alert('Could not update', e.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const Checkbox = ({ checked }) => (
    <View style={[styles.checkbox, checked && styles.checkboxOn]}>
      {checked && <Text style={styles.checkboxTick}>✓</Text>}
    </View>
  );

  return (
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
            <Text style={styles.headerTitle}>Change Subscription</Text>
          </View>
        </LinearGradient>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Info box */}
          <View style={styles.infoBox}>
            <View style={styles.infoIcon}>
              <Text style={styles.infoIconText}>i</Text>
            </View>
            <Text style={styles.infoText}>
              You can change your subscription only once per month.
            </Text>
          </View>

          {/* Tin type — live /get_subscription_slots options. */}
          <Text style={styles.sectionTitle}>Update Tin Type</Text>
          {options === null && !optionsError && <LoadingState color={TEAL} />}
          {optionsError && (
            <ErrorState
              message="Could not load subscription options."
              onRetry={() => setOptionsKey(k => k + 1)}
              color={TEAL}
            />
          )}
          {tinTypes.map(tinKeyValue => {
            const tin = { key: tinKeyValue, label: tinLabelOf(tinKeyValue) };
            const selected = tinKey === tin.key;
            return (
              <View key={tin.key} style={styles.tinCard}>
                <View style={styles.tinTop}>
                  <Image source={bottleImage} style={styles.tinImage} resizeMode="contain" />
                  <View style={styles.tinInfo}>
                    <View style={styles.tinTitleRow}>
                      <Text style={styles.tinTitle}>{tin.label}</Text>
                      {tin.key === 'Premium' && <Text style={styles.viewMore}>View More</Text>}
                    </View>

                    {waterTypes.map(w => {
                      const checked = selected && waterType === w;
                      return (
                        <TouchableOpacity
                          key={w}
                          style={styles.waterRow}
                          activeOpacity={0.7}
                          onPress={() => {
                            setTinKey(tin.key);
                            setWaterType(w);
                          }}
                        >
                          <Checkbox checked={checked} />
                          <Text style={styles.waterLabel}>{w}</Text>
                          <Text style={styles.waterPrice}>₹{priceOf(tin.key, w)}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.tinBtn, selected ? styles.tinBtnSelected : styles.tinBtnSelect]}
                  activeOpacity={0.85}
                  onPress={() => setTinKey(tin.key)}
                >
                  <Text style={selected ? styles.tinBtnSelectedText : styles.tinBtnSelectText}>
                    {selected ? 'Selected' : 'Select'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}

          {/* Delivery frequency */}
          <Text style={styles.sectionTitle}>Delivery Frequency</Text>
          <TouchableOpacity style={styles.dropdown} activeOpacity={0.8} onPress={() => setFreqOpen(o => !o)}>
            <Text style={styles.dropdownText}>{selectedTimeline?.timeline || 'Select frequency'}</Text>
            <Image
              source={chevronDownIcon}
              style={[styles.dropdownChevron, freqOpen && styles.dropdownChevronOpen]}
              resizeMode="contain"
            />
          </TouchableOpacity>
          {freqOpen && (
            <View style={styles.dropdownList}>
              {timelines.map(t => {
                const active = t.id === timelineId;
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={styles.dropdownItem}
                    activeOpacity={0.7}
                    onPress={() => {
                      setTimelineId(t.id);
                      setFreqOpen(false);
                    }}
                  >
                    <Text style={[styles.dropdownItemText, active && styles.dropdownItemTextActive]}>
                      {t.timeline}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Delivery slot */}
          <Text style={styles.sectionTitle}>Delivery Slot</Text>
          {options !== null && !slots.includes(slotValue) && (
            <Text style={styles.slotNotice}>
              {slots.length
                ? 'Your current slot is no longer available. Please choose another.'
                : 'No delivery slots available right now.'}
            </Text>
          )}
          <View style={styles.slotRow}>
            {slots.map(slotRaw => {
              const s = {
                value: slotRaw,
                label: slotLabelOf(slotRaw),
                time: slotTimeOf(slotRaw),
              };
              const active = slotValue === s.value;
              return (
                <TouchableOpacity
                  key={s.value}
                  style={[styles.slotCard, active && styles.slotCardActive]}
                  activeOpacity={0.85}
                  onPress={() => setSlotValue(s.value)}
                >
                  <View style={styles.slotHeader}>
                    <Text style={[styles.slotLabel, active && styles.slotLabelActive]}>{s.label}</Text>
                    {active && (
                      <View style={styles.slotCheck}>
                        <Text style={styles.slotCheckTick}>✓</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.slotTime}>{s.time}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* Update button */}
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 }]}>
          <TouchableOpacity
            style={[styles.updateBtn, loading && styles.updateBtnDisabled]}
            activeOpacity={0.9}
            onPress={handleUpdate}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.updateBtnText}>Update Subscription</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export default ChangeSubscription;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6FBFD' },

  // ---- Header ----
  header: { paddingBottom: 16 },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('5%'),
  },
  backIcon: {
    width: wp('5%'),
    height: wp('5%'),
    tintColor: '#1A1A1A',
    marginRight: wp('4%'),
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#1A1A1A' },

  // ---- Scroll ----
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: wp('4%'),
    paddingTop: hp('2%'),
    paddingBottom: hp('3%'),
  },

  // ---- Info box ----
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F4F9',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: hp('2.2%'),
  },
  infoIcon: {
    width: wp('5.5%'),
    height: wp('5.5%'),
    borderRadius: wp('5.5%') / 2,
    backgroundColor: TEAL,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  infoIconText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', fontStyle: 'italic' },
  infoText: { flex: 1, fontSize: 12.5, color: TEAL, lineHeight: 18 },

  // ---- Section ----
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1A1A1A',
    marginBottom: hp('1.2%'),
    marginTop: hp('0.6%'),
  },

  // ---- Tin card ----
  tinCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    padding: wp('3.5%'),
    marginBottom: hp('1.6%'),
  },
  tinTop: { flexDirection: 'row' },
  tinImage: {
    width: wp('22%'),
    height: wp('26%'),
    marginRight: wp('3%'),
  },
  tinInfo: { flex: 1, justifyContent: 'center' },
  tinTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  tinTitle: { fontSize: 15, fontWeight: '700', color: '#1A1A1A' },
  viewMore: { fontSize: 11, fontWeight: '600', color: TEAL, textDecorationLine: 'underline' },
  waterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  checkbox: {
    width: wp('5%'),
    height: wp('5%'),
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#C7CED3',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  checkboxOn: { backgroundColor: TEAL, borderColor: TEAL },
  checkboxTick: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  waterLabel: { flex: 1, fontSize: 13, color: '#374151', fontWeight: '500' },
  waterPrice: { fontSize: 13, fontWeight: '700', color: '#1A1A1A' },

  tinBtn: {
    marginTop: 12,
    borderRadius: 10,
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tinBtnSelected: { backgroundColor: '#E8F4F9', borderWidth: 1, borderColor: TEAL },
  tinBtnSelect: { backgroundColor: TEAL },
  tinBtnSelectedText: { fontSize: 14, fontWeight: '700', color: TEAL },
  tinBtnSelectText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },

  // ---- Dropdown ----
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9DEE3',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: hp('2.2%'),
  },
  dropdownText: { fontSize: 14, fontWeight: '600', color: '#1A1A1A' },
  dropdownChevron: { width: wp('4%'), height: wp('4%'), tintColor: '#6B7280' },
  dropdownChevronOpen: { transform: [{ rotate: '180deg' }] },
  dropdownList: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9DEE3',
    borderRadius: 10,
    marginTop: -hp('1.6%'),
    marginBottom: hp('2.2%'),
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  dropdownItemText: { fontSize: 14, color: '#4B5563' },
  dropdownItemTextActive: { color: TEAL, fontWeight: '700' },

  // ---- Slots ----
  slotNotice: { fontSize: 12.5, color: '#6B7280', marginBottom: 10 },
  slotRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  slotCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9DEE3',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  slotCardActive: { borderColor: TEAL, backgroundColor: '#E8F4F9' },
  slotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slotLabel: { fontSize: 15, fontWeight: '700', color: '#1A1A1A' },
  slotLabelActive: { color: TEAL },
  slotCheck: {
    width: wp('5%'),
    height: wp('5%'),
    borderRadius: wp('5%') / 2,
    backgroundColor: TEAL,
    justifyContent: 'center',
    alignItems: 'center',
  },
  slotCheckTick: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  slotTime: { fontSize: 12, color: '#6B7280', marginTop: 6 },

  // ---- Bottom bar ----
  bottomBar: {
    paddingHorizontal: wp('4%'),
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
    backgroundColor: '#FFFFFF',
  },
  updateBtn: {
    backgroundColor: TEAL,
    borderRadius: 12,
    paddingVertical: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  updateBtnDisabled: { opacity: 0.7 },
  updateBtnText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
});
