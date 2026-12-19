import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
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
import { pauseSubscription } from '../../api/subscription';

const backIcon = require('../../assets/icons/back.png');
const calendarIcon = require('../../assets/icons/calender.png');
const chevronDownIcon = require('../../assets/icons/chevronDown.png');

const TEAL = '#0E7C9D';
const RED = '#E53935';

// How long the delivery can be paused for -> number of days sent to the backend.
const PAUSE_OPTIONS = [
  { label: '1 day', days: 1 },
  { label: '2 days', days: 2 },
  { label: '3 days', days: 3 },
  { label: '1 week', days: 7 },
];

const PauseDelivery = ({ visible, onClose, nextDelivery = '—', subscriptionId, customerId, onPaused, onFailed }) => {
  const insets = useSafeAreaInsets();
  const [pauseFor, setPauseFor] = useState(PAUSE_OPTIONS[0]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const handlePause = async () => {
    if (loading) return;
    if (!subscriptionId || !customerId) {
      Alert.alert('Unavailable', 'This subscription cannot be paused right now.');
      return;
    }
    setLoading(true);
    try {
      const result = await pauseSubscription({
        customerId,
        id: subscriptionId,
        pauseDays: pauseFor.days,
      });
      if (onPaused) onPaused(result);
      Alert.alert(
        'Delivery Paused',
        result?.next_delivery_date
          ? `Paused for ${pauseFor.label}. Deliveries resume automatically on ${result.next_delivery_date}.`
          : `Paused for ${pauseFor.label}. Deliveries resume automatically afterwards.`,
      );
      onClose && onClose();
    } catch (e) {
      Alert.alert('Could not pause', e.message || 'Please try again.');
      // Refused usually means the screen is out of date (already paused, cutoff passed).
      if (onFailed) onFailed();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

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
            <Text style={styles.headerTitle}>Skip Delivery</Text>
          </View>
        </LinearGradient>

        {/* Body */}
        <View style={styles.body}>
          {/* Calendar icon with red X badge */}
          <View style={styles.calendarWrap}>
            <Image source={calendarIcon} style={styles.calendarIcon} resizeMode="contain" />
            <View style={styles.xBadge}>
              <Text style={styles.xBadgeText}>✕</Text>
            </View>
          </View>

          {/* Title + next delivery */}
          <Text style={styles.title}>Pause Delivery?</Text>
          <Text style={styles.subtitle}>Your next delivery is on</Text>
          <Text style={styles.dateText}>{nextDelivery}</Text>

          {/* Info box */}
          <View style={styles.infoBox}>
            <View style={styles.infoIcon}>
              <Text style={styles.infoIconText}>i</Text>
            </View>
            <Text style={styles.infoText}>
              You can pause a delivery only before 12 AM (midnight) on its delivery
              date. Your subscription resumes automatically after the paused days.
            </Text>
          </View>

          {/* Pause for dropdown */}
          <Text style={styles.pauseForLabel}>Pause for</Text>
          <TouchableOpacity
            style={styles.dropdown}
            activeOpacity={0.8}
            onPress={() => setOpen(o => !o)}
          >
            <Text style={styles.dropdownText}>{pauseFor.label}</Text>
            <Image
              source={chevronDownIcon}
              style={[styles.dropdownChevron, open && styles.dropdownChevronOpen]}
              resizeMode="contain"
            />
          </TouchableOpacity>

          {open && (
            <View style={styles.dropdownList}>
              {PAUSE_OPTIONS.map(opt => {
                const active = opt.days === pauseFor.days;
                return (
                  <TouchableOpacity
                    key={opt.days}
                    style={styles.dropdownItem}
                    activeOpacity={0.7}
                    onPress={() => {
                      setPauseFor(opt);
                      setOpen(false);
                    }}
                  >
                    <Text style={[styles.dropdownItemText, active && styles.dropdownItemTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Spacer pushes the actions to the bottom */}
          <View style={styles.spacer} />

          {/* Pause + Cancel */}
          <View style={[styles.bottomSection, { paddingBottom: insets.bottom + 10 }]}>
            <TouchableOpacity
              style={[styles.pauseBtn, loading && styles.pauseBtnDisabled]}
              activeOpacity={0.85}
              onPress={handlePause}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color={TEAL} />
              ) : (
                <Text style={styles.pauseBtnText}>Pause</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity activeOpacity={0.7} onPress={onClose} disabled={loading}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default PauseDelivery;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // ---- Header ----
  header: {
    paddingBottom: 16,
  },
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
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
  },

  // ---- Body ----
  body: {
    flex: 1,
    paddingHorizontal: wp('6%'),
    paddingTop: hp('4%'),
  },

  // ---- Calendar icon ----
  calendarWrap: {
    alignSelf: 'center',
    width: wp('18%'),
    height: wp('18%'),
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: hp('2%'),
  },
  calendarIcon: {
    width: '100%',
    height: '100%',
    tintColor: TEAL,
  },
  xBadge: {
    position: 'absolute',
    right: -2,
    bottom: 2,
    width: wp('6.5%'),
    height: wp('6.5%'),
    borderRadius: wp('6.5%') / 2,
    backgroundColor: RED,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  xBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 14,
  },

  // ---- Title ----
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1A1A1A',
    textAlign: 'center',
    marginBottom: hp('0.8%'),
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  dateText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1A1A1A',
    textAlign: 'center',
    marginTop: 2,
    marginBottom: hp('2.5%'),
  },

  // ---- Info box ----
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F4F9',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: hp('3%'),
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
  infoIconText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    fontStyle: 'italic',
  },
  infoText: {
    flex: 1,
    fontSize: 12.5,
    color: TEAL,
    lineHeight: 18,
  },

  // ---- Dropdown ----
  pauseForLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 8,
  },
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#D9DEE3',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  dropdownText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  dropdownChevron: {
    width: wp('4%'),
    height: wp('4%'),
    tintColor: '#6B7280',
    transform: [{ rotate: '0deg' }],
  },
  dropdownChevronOpen: {
    transform: [{ rotate: '180deg' }],
  },
  dropdownList: {
    borderWidth: 1,
    borderColor: '#D9DEE3',
    borderTopWidth: 0,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    marginTop: -2,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  dropdownItemText: {
    fontSize: 14,
    color: '#4B5563',
  },
  dropdownItemTextActive: {
    color: TEAL,
    fontWeight: '700',
  },

  // ---- Bottom actions ----
  spacer: {
    flex: 1,
  },
  bottomSection: {
    paddingTop: hp('2%'),
  },
  pauseBtn: {
    backgroundColor: '#E8F4F9',
    borderWidth: 1,
    borderColor: TEAL,
    borderRadius: 12,
    paddingVertical: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pauseBtnDisabled: {
    opacity: 0.6,
  },
  pauseBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: TEAL,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: hp('1.6%'),
  },
});
