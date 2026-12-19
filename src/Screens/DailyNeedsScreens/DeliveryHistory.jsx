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
  ActivityIndicator,
} from 'react-native';
import LinearGradient from '../../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { getSubscriptionHistory } from '../../api/subscription';

const backIcon = require('../../assets/icons/back.png');
const calendarIcon = require('../../assets/icons/calender.png');
const bottleImage = require('../../assets/waterStore3.png');

const TEAL = '#0E7C9D';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Same UTC-midnight pitfall as the other subscription screens: a date-only string
// through `new Date()` reads back as the previous day on devices west of UTC.
const formatDate = iso => {
  if (!iso) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
  const d = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return `${WEEKDAYS[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

// Map a stored slot string to a friendly label.
const slotLabel = slot => {
  const s = String(slot || '');
  if (/10\s*am|morning/i.test(s)) return 'Morning (10 AM – 11 AM)';
  if (/1\s*pm|even/i.test(s)) return 'Evening (1 PM – 3 PM)';
  return s || '—';
};

// Badge style by delivery status.
const statusStyleFor = s =>
  s === 'Delivered' ? styles.badgeDelivered : s === 'Rejected' ? styles.badgeRejected : styles.badgeScheduled;
const statusTextStyleFor = s =>
  s === 'Delivered' ? styles.badgeTextDelivered : s === 'Rejected' ? styles.badgeTextRejected : styles.badgeTextScheduled;

const HistoryCard = ({ item }) => {
  const tin = item.tin_type ? `${item.tin_type} Tin` : '';
  const subtitle = [tin, item.water_type].filter(Boolean).join(' · ');
  const status = item.status_text || 'Scheduled';
  return (
    <View style={styles.card}>
      <Image source={bottleImage} style={styles.bottle} resizeMode="contain" />

      <View style={styles.cardInfo}>
        <Text style={styles.date}>{formatDate(item.delivery_date)}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        <View style={styles.slotRow}>
          <Image source={calendarIcon} style={styles.slotIcon} resizeMode="contain" />
          <Text style={styles.slotText}>{slotLabel(item.delivery_slot)}</Text>
        </View>
      </View>

      <View style={styles.cardRight}>
        <View style={[styles.badge, statusStyleFor(status)]}>
          <Text style={[styles.badgeText, statusTextStyleFor(status)]}>{status}</Text>
        </View>
        {item.received_item_amount != null && (
          <Text style={styles.price}>₹{item.received_item_amount}</Text>
        )}
      </View>
    </View>
  );
};

const DeliveryHistory = ({ visible, onClose, subscriptionId, customerId }) => {
  const insets = useSafeAreaInsets();
  const [history, setHistory] = useState(null); // null = loading
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!visible) return undefined;
    if (!subscriptionId || !customerId) {
      setHistory([]);
      setRefreshing(false);
      return undefined;
    }
    let cancelled = false;
    if (refreshKey === 0) setHistory(null);
    getSubscriptionHistory(customerId, subscriptionId)
      .then(list => {
        if (!cancelled) setHistory(list);
      })
      .catch(e => {
        console.log('[DeliveryHistory] getSubscriptionHistory error:', e.message);
        if (!cancelled) setHistory([]);
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, subscriptionId, customerId, refreshKey]);

  const onRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshKey(key => key + 1);
  };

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
            <Text style={styles.headerTitle}>Delivery History</Text>
          </View>
        </LinearGradient>

        {history == null ? (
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
            {history.length === 0 ? <Text style={styles.emptyText}>No deliveries yet.</Text> : history.map(item => (
              <HistoryCard key={item.id} item={item} />
            ))}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
};

export default DeliveryHistory;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4FBFD' },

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

  // ---- States ----
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: wp('3.8%'), color: '#8A9AA0' },

  // ---- Scroll ----
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: wp('4%'),
    paddingTop: hp('2%'),
    paddingBottom: hp('4%'),
  },

  // ---- Card ----
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECECEC',
    paddingVertical: hp('1.5%'),
    paddingHorizontal: wp('3.5%'),
    marginBottom: hp('1.4%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  bottle: {
    width: wp('11%'),
    height: wp('13%'),
    marginRight: wp('3%'),
  },
  cardInfo: { flex: 1 },
  date: { fontSize: 14, fontWeight: '700', color: '#1A1A1A' },
  subtitle: { fontSize: 12, color: '#6B7280', marginTop: 3 },
  slotRow: { flexDirection: 'row', alignItems: 'center', marginTop: 5 },
  slotIcon: { width: wp('3.4%'), height: wp('3.4%'), tintColor: '#9CA3AF', marginRight: 5 },
  slotText: { fontSize: 11.5, color: '#9CA3AF' },

  cardRight: { alignItems: 'flex-end', marginLeft: 8 },
  badge: {
    borderRadius: 6,
    paddingHorizontal: wp('2.5%'),
    paddingVertical: hp('0.5%'),
  },
  badgeDelivered: { backgroundColor: '#E7F9EE' },
  badgeScheduled: { backgroundColor: '#FEF3C7' },
  badgeRejected: { backgroundColor: '#FEE2E2' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  badgeTextDelivered: { color: '#16A34A' },
  badgeTextScheduled: { color: '#B45309' },
  badgeTextRejected: { color: '#DC2626' },
  price: { fontSize: 14, fontWeight: '800', color: '#1A1A1A', marginTop: 8 },
});
