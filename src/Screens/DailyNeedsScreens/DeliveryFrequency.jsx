import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Modal,
  StatusBar,
} from 'react-native';
import LinearGradient from '../../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import SubscriptionSummary from './SubscriptionSummar';
import { getSubscriptionTimeline } from '../../api/subscription';
import { LoadingState, ErrorState, EmptyState } from '../../components/DataState';

const backIcon = require('../../assets/icons/back.png');
const calendarIcon = require('../../assets/icons/calender.png');

const TEAL = '#0E7C9D';

const describeFrequency = days =>
  Number(days) === 1 ? 'Get water every day.' : `Once in ${days} days.`;

const DeliveryFrequency = ({ visible, onClose, data, onSelectFrequency, customer }) => {
  const insets = useSafeAreaInsets();
  // Frequencies from the backend (subscription_timeline). null = still loading.
  const [timelines, setTimelines] = useState(null);
  // Selected timeline_id (numeric) — what /subscription_order_placed needs.
  const [selectedFrequency, setSelectedFrequency] = useState(null);
  const [summaryModal, setSummaryModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadError, setLoadError] = useState(false);

  // Load the delivery frequencies when the screen opens. subscription_timeline
  // is the only source — there is no local list to fall back to.
  useEffect(() => {
    if (!visible) return undefined;
    let cancelled = false;
    setLoadError(false);
    getSubscriptionTimeline()
      .then(list => {
        if (!cancelled) setTimelines(Array.isArray(list) ? list : []);
      })
      .catch(e => {
        console.log('[DeliveryFrequency] getSubscriptionTimeline error:', e.message);
        if (!cancelled) {
          setTimelines([]);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, refreshKey]);

  const onRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshKey(key => key + 1);
  };

  // Map timeline rows into renderable options.
  const options = (timelines || []).map(t => ({
    id: t.id,
    title: t.timeline,
    description: describeFrequency(t.interval_days),
    intervalDays: t.interval_days,
  }));

  // Default the selection to the first option once options are available.
  useEffect(() => {
    if (options.length && !options.some(o => o.id === selectedFrequency)) {
      setSelectedFrequency(options[0].id);
    }
  }, [timelines]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedOption = options.find(o => o.id === selectedFrequency) || options[0];

  const handleContinue = () => {
    setSummaryModal(true);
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
              <Text style={styles.headerTitle}>Create Subscription</Text>
              <View style={{ width: wp('6%') }} />
            </View>
          </LinearGradient>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          >
            {/* Section Title */}
            <Text style={styles.sectionTitle}>Select Delivery Frequency</Text>

            {/* Frequency Options — live subscription_timeline rows only. */}
            {timelines === null ? (
              <LoadingState color={TEAL} />
            ) : loadError ? (
              <ErrorState
                message="Could not load delivery frequencies."
                onRetry={() => setRefreshKey(k => k + 1)}
                color={TEAL}
              />
            ) : options.length === 0 ? (
              <EmptyState message="No delivery frequencies are configured yet." />
            ) : (
            <View style={styles.optionsContainer}>
              {options.map((option) => {
                const isSelected = selectedFrequency === option.id;
                return (
                  <TouchableOpacity
                    key={option.id}
                    style={[styles.option, isSelected && styles.optionActive]}
                    activeOpacity={0.75}
                    onPress={() => setSelectedFrequency(option.id)}
                  >
                    <View style={styles.optionLeft}>
                      <View style={styles.optionIcon}>
                        <Image source={calendarIcon} style={styles.optionIconImg} resizeMode="contain" />
                      </View>
                      <View style={styles.optionTextSection}>
                        <Text style={styles.optionTitle}>{option.title}</Text>
                        <Text style={styles.optionDesc}>{option.description}</Text>
                      </View>
                    </View>

                    {/* Radio Button */}
                    <View style={[styles.radio, isSelected && styles.radioActive]}>
                      {isSelected && <View style={styles.radioDot} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
            )}
          </ScrollView>

          {/* Continue Button */}
          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
            <TouchableOpacity
              style={styles.continueBtn}
              activeOpacity={0.85}
              onPress={handleContinue}
            >
              <Text style={styles.continueBtnText}>Continue</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Subscription Summary Modal */}
      <SubscriptionSummary
        visible={summaryModal}
        onClose={() => setSummaryModal(false)}
        customer={customer}
        data={{
          storeName: data?.storeName,
          storeArea: data?.storeArea,
          tinType: data?.tinType,
          waterType: data?.waterType,
          deliveryFrequency: selectedOption?.title || '',
          deliverySlot: data?.deliverySlot || 'Morning',
          deliveryAddress: data?.deliveryAddress,
          price: data?.price,
          measurement: data?.measurement,
          // Needed to create the subscription in the backend.
          itemId: data?.itemId,
          actualPrice: data?.actualPrice,
          timelineId: selectedOption?.id,
        }}
        onConfirm={(summaryData) => {
          if (onSelectFrequency) {
            onSelectFrequency({
              frequency: selectedOption?.title || '',
              timelineId: selectedOption?.id,
              intervalDays: selectedOption?.intervalDays,
              ...summaryData,
            });
          }
          setSummaryModal(false);
          onClose();
        }}
      />
    </>
  );
};

export default DeliveryFrequency;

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
    width: wp('6%'),
    height: wp('6%'),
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

  // ---- Section Title ----
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: hp('2.5%'),
    marginBottom: hp('2%'),
    paddingHorizontal: wp('5%'),
  },

  // ---- Options ----
  optionsContainer: {
    paddingHorizontal: wp('4%'),
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
  },
  optionActive: {
    borderColor: TEAL,
    backgroundColor: '#E8F6FA',
  },
  optionLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  optionIcon: {
    width: wp('11%'),
    height: wp('11%'),
    borderRadius: wp('11%') / 2,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  optionIconImg: {
    width: wp('6%'),
    height: wp('6%'),
    tintColor: TEAL,
  },
  optionTextSection: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  optionDesc: {
    fontSize: 12,
    fontWeight: '400',
    color: '#9E9E9E',
    lineHeight: 16,
  },

  // ---- Radio Button ----
  radio: {
    width: wp('6%'),
    height: wp('6%'),
    borderRadius: wp('6%') / 2,
    borderWidth: 2,
    borderColor: '#D0D0D0',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
  },
  radioActive: {
    borderColor: TEAL,
  },
  radioDot: {
    width: wp('3%'),
    height: wp('3%'),
    borderRadius: wp('3%') / 2,
    backgroundColor: TEAL,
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
  },
  continueBtn: {
    backgroundColor: TEAL,
    borderRadius: 12,
    paddingVertical: hp('2%'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  continueBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
