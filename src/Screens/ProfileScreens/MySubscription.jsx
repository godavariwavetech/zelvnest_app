import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
  AppState,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import LinearGradient from '../../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const bottleFallback = require('../../assets/waterStore3.png');
const backIcon = require('../../assets/icons/back.png');
import { resolveBannerImageUrl } from '../../api/config';
import { getSubscriptionOrders } from '../../api/subscription';
import SubscriptionDetails from '../DailyNeedsScreens/SubscriptionDetails';

const TEAL = '#0E7C9D';
const GREEN = '#22C55E';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// The API sends plain calendar dates ('2026-12-16'). `new Date('2026-12-16')`
// parses those as UTC midnight and the getters below read local time, which shows
// the previous day on any device set west of UTC. The parts are split by hand so a
// delivery date renders as the same calendar day in every device timezone.
const formatDate = iso => {
  if (!iso) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
  const d = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return `${WEEKDAYS[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]}`;
};

const statusOf = s => {
  const code = Number(s.subscription_status);
  if (code === 3) return 'Cancelled';
  if (code === 0) return 'Active';
  return 'Inactive';
};

// Badge colour by status text.
const badgeStyleFor = s =>
  s === 'Active' ? styles.badgeActive : s === 'Paused' ? styles.badgePaused : styles.badgeInactive;
const badgeTextStyleFor = s =>
  s === 'Active' ? styles.badgeTextActive : s === 'Paused' ? styles.badgeTextPaused : styles.badgeTextInactive;

const SubscriptionCard = ({ item, onPress }) => {
  const [imgError, setImgError] = useState(false);
  const uri = resolveBannerImageUrl(item.item_image);
  const source = uri && !imgError ? { uri } : bottleFallback;
  const subtitle = [item.tin_type, item.water_type].filter(Boolean).join(' • ');
  const status = item.status_text || statusOf(item);
  const paused = status === 'Paused';

  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.85} onPress={() => onPress && onPress(item)}>
      <View style={styles.cardTop}>
        <View style={styles.storeInfoLeft}>
          <Image
            source={source}
            style={styles.bottleImage}
            resizeMode="contain"
            onError={() => setImgError(true)}
          />
          <View style={styles.storeTextSection}>
            <Text style={styles.storeName} numberOfLines={1}>
              {item.item_name || 'Water Subscription'}
            </Text>
            {!!subtitle && <Text style={styles.storeDesc}>{subtitle}</Text>}
            {!!item.order_id && <Text style={styles.storeDesc}>Order ID: {item.order_id}</Text>}
          </View>
        </View>
        <View style={[styles.badge, badgeStyleFor(status)]}>
          <Text style={[styles.badgeText, badgeTextStyleFor(status)]}>{status}</Text>
        </View>
      </View>

      {/* Paused notice */}
      {paused && (
        <View style={styles.pausedNote}>
          <Text style={styles.pausedNoteText}>
            ⏸  Paused till {formatDate(item.pause_until)} · resumes {formatDate(item.next_delivery_date)}
          </Text>
        </View>
      )}

      <View style={styles.divider} />

      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Delivery Frequency</Text>
        <Text style={styles.detailValue}>{item.subscription_type || '—'}</Text>
      </View>
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Delivery Slot</Text>
        <Text style={styles.detailValue}>{item.delivery_slot || '—'}</Text>
      </View>
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Next Delivery</Text>
        <Text style={styles.detailValue}>{formatDate(item.next_delivery_date)}</Text>
      </View>
      <View style={[styles.detailRow, styles.detailRowLast]}>
        <Text style={styles.detailLabel}>Price per Can</Text>
        <Text style={styles.detailValue}>₹{item.item_price} (COD)</Text>
      </View>
    </TouchableOpacity>
  );
};

// Map a raw subscription row to the SubscriptionDetails `subscription` shape.
const toDetail = item => ({
  id: item.id,
  customer_id: item.customer_id,
  storeName: item.item_name || 'Water Subscription',
  tinType: item.tin_type,
  waterType: item.water_type,
  deliveryFrequency: item.subscription_type,
  deliverySlot: item.delivery_slot,
  nextDelivery: formatDate(item.next_delivery_date),
  price: item.item_price,
  status: item.status_text || statusOf(item),
  pauseUntil: item.pause_until ? formatDate(item.pause_until) : null,
  canPause: !!Number(item.can_pause),
});

const MySubscription = ({ onBack, customer }) => {
  const insets = useSafeAreaInsets();
  const [subs, setSubs] = useState(null); // null = loading
  // The subscription whose details are open (null = list view).
  const [selectedSub, setSelectedSub] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const customerId = customer?.customer_id;

  // Load (and silently refresh) this customer's subscriptions. Keeps the current
  // list visible during a refresh so there's no spinner flash after a pause.
  const load = useCallback(async () => {
    if (!customerId) {
      setSubs([]);
      setRefreshing(false);
      return;
    }
    try {
      const list = await getSubscriptionOrders(customerId);
      setSubs(list);
      // The details sheet renders from `selectedSub`, so re-point it at the row that
      // just came back; without this the sheet keeps the pre-pause next delivery date.
      setSelectedSub(prev => (prev ? list.find(s2 => s2.id === prev.id) || prev : prev));
    } catch (e) {
      console.log('[MySubscription] getSubscriptionOrders error:', e.message);
      setSubs(prev => prev || []);
    } finally {
      setRefreshing(false);
    }
  }, [customerId]);

  const onRefresh = useCallback(() => {
    if (refreshing) return;
    setRefreshing(true);
    load();
  }, [load, refreshing]);

  useEffect(() => {
    load();
  }, [load]);

  // Status and cutoff change at midnight, so refetch when the app is reopened.
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') load();
    });
    return () => sub.remove();
  }, [load]);

  const openSub = item => {
    setSelectedSub(item);
    load();
  };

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
            My Subscription
          </Text>
        </View>
      </LinearGradient>

      {subs == null ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={TEAL} />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {subs.length === 0 ? (
            <View style={styles.center}><Text style={styles.emptyText}>You have no subscriptions yet.</Text></View>
          ) : subs.map(item => (
            <SubscriptionCard key={item.id} item={item} onPress={openSub} />
          ))}
        </ScrollView>
      )}

      {/* Tapped subscription -> its details (with Pause / Change / History) */}
      <Modal
        visible={!!selectedSub}
        animationType="slide"
        onRequestClose={() => setSelectedSub(null)}
        statusBarTranslucent
      >
        {selectedSub && (
          <SubscriptionDetails
            subscription={toDetail(selectedSub)}
            customer={customer}
            navigation={{ goBack: () => setSelectedSub(null) }}
            onPaused={load}
            onRefresh={load}
            onChanged={load}
          />
        )}
      </Modal>
    </View>
  );
};

export default MySubscription;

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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: wp('3.8%'), color: '#8A9AA0' },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: wp('4%'),
    paddingTop: hp('2%'),
    paddingBottom: hp('4%'),
  },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: wp('4%'),
    marginBottom: hp('1.6%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  storeInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  bottleImage: {
    width: wp('13%'),
    height: wp('13%'),
    marginRight: wp('3%'),
  },
  storeTextSection: {
    flex: 1,
  },
  storeName: {
    fontSize: wp('4%'),
    fontWeight: '700',
    color: '#1A1A1A',
  },
  storeDesc: {
    fontSize: wp('3.3%'),
    color: '#7A7A7A',
    marginTop: 2,
  },
  badge: {
    borderRadius: 20,
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.5%'),
    marginLeft: 8,
  },
  badgeActive: { backgroundColor: '#E7F9EE' },
  badgePaused: { backgroundColor: '#FEF3C7' },
  badgeInactive: { backgroundColor: '#F0F0F0' },
  badgeText: { fontSize: wp('3%'), fontWeight: '700' },
  badgeTextActive: { color: GREEN },
  badgeTextPaused: { color: '#B45309' },
  badgeTextInactive: { color: '#8A8A8A' },

  // ---- Paused notice ----
  pausedNote: {
    backgroundColor: '#FFF7E6',
    borderRadius: 8,
    paddingVertical: hp('0.9%'),
    paddingHorizontal: wp('3%'),
    marginTop: hp('1.2%'),
  },
  pausedNoteText: {
    fontSize: wp('3.1%'),
    fontWeight: '600',
    color: '#B45309',
  },

  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginVertical: hp('1.6%'),
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: hp('0.9%'),
  },
  detailRowLast: { paddingBottom: 0 },
  detailLabel: {
    fontSize: wp('3.5%'),
    color: '#7A7A7A',
  },
  detailValue: {
    fontSize: wp('3.5%'),
    fontWeight: '700',
    color: '#1A1A1A',
    maxWidth: '55%',
    textAlign: 'right',
  },
});
