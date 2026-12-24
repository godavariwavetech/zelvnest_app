import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import ScreenHeader from '../../components/ScreenHeader';
import { LoadingState, ErrorState, EmptyState } from '../../components/DataState';
import { getCustomerNotifications, markNotificationsRead, deleteNotifications } from '../../api/notifications';
import { useOrderNav } from '../../context/OrderNavContext';

const TEAL = '#0E7C9D';
const PAGE_SIZE = 50;

// The row shape isn't fixed, so read the first text-like field that is present.
const pick = (row, keys) => {
  const key = keys.find(k => row?.[k] != null && String(row[k]).trim() !== '');
  return key ? String(row[key]) : '';
};
const titleOf = n => pick(n, ['notification_title', 'title', 'heading']);
const bodyOf = n => pick(n, ['notification_description', 'description', 'message', 'body', 'notification_body']);
const timeOf = n => pick(n, ['created_at', 'created_on', 'notification_time', 'date', 'time']);
const isUnread = n => {
  if (n?.is_read != null) return Number(n.is_read) === 0 || n.is_read === false;
  if (n?.read_status != null) return Number(n.read_status) === 0 || n.read_status === false;
  return false;
};

const formatTime = raw => {
  if (!raw) return '';
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? raw : d.toLocaleString();
};

const Notifications = ({ onBack, customer }) => {
  const customerId = customer?.customer_id ?? customer?.id;
  const { openOrder } = useOrderNav();

  const [items, setItems] = useState(null); // null = loading
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const itemsRef = useRef([]);

  const load = useCallback(async () => {
    if (!customerId) {
      setItems([]);
      return;
    }
    try {
      setError(false);
      const list = await getCustomerNotifications(customerId, PAGE_SIZE, 0);
      itemsRef.current = list;
      setItems(list);
      setHasMore(list.length >= PAGE_SIZE);
      // Opening the history marks everything as read, which clears the red dot
      // on the Profile bell. Fire-and-forget: failing here must not block the list.
      markNotificationsRead(customerId).catch(e =>
        console.log('[Notifications] mark read error:', e.message),
      );
    } catch (e) {
      console.log('[Notifications] load error:', e.message);
      setError(true);
    } finally {
      setRefreshing(false);
    }
  }, [customerId]);

  useEffect(() => {
    load();
  }, [load]);

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const next = await getCustomerNotifications(customerId, PAGE_SIZE, itemsRef.current.length);
      itemsRef.current = [...itemsRef.current, ...next];
      setItems(itemsRef.current);
      setHasMore(next.length >= PAGE_SIZE);
    } catch (e) {
      console.log('[Notifications] loadMore error:', e.message);
    } finally {
      setLoadingMore(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const clearOne = async n => {
    try {
      await deleteNotifications(customerId, n.id);
      itemsRef.current = itemsRef.current.filter(x => x.id !== n.id);
      setItems(itemsRef.current);
    } catch (e) {
      Alert.alert('Could not clear', e.message);
    }
  };

  const clearAll = async () => {
    setClearing(true);
    try {
      await deleteNotifications(customerId);
      itemsRef.current = [];
      setItems([]);
      setHasMore(false);
      setConfirmOpen(false);
    } catch (e) {
      setConfirmOpen(false);
      Alert.alert('Could not clear', e.message);
    } finally {
      setClearing(false);
    }
  };

  const onPressItem = n => {
    if (n.reference_id != null && openOrder) openOrder(n.reference_id);
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="Notifications" onBack={onBack} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[TEAL]} />
        }
      >
        {error ? (
          <ErrorState message="Could not load notifications." onRetry={load} color={TEAL} />
        ) : items === null ? (
          <LoadingState color={TEAL} />
        ) : items.length === 0 ? (
          <EmptyState message="You have no notifications yet." />
        ) : (
          <>
            <TouchableOpacity style={styles.clearAllBtn} onPress={() => setConfirmOpen(true)} activeOpacity={0.7}>
              <Text style={styles.clearAllText}>🗑  Clear all</Text>
            </TouchableOpacity>
            {items.map((n, i) => (
              <TouchableOpacity
                key={n.id ?? i}
                activeOpacity={n.reference_id != null ? 0.7 : 1}
                style={[styles.card, isUnread(n) && styles.cardUnread]}
                onPress={() => onPressItem(n)}
              >
                <Text style={styles.icon}>🔔</Text>
                <View style={styles.info}>
                  <Text style={styles.title}>{titleOf(n)}</Text>
                  {!!bodyOf(n) && <Text style={styles.body}>{bodyOf(n)}</Text>}
                  {!!timeOf(n) && <Text style={styles.time}>{formatTime(timeOf(n))}</Text>}
                </View>
                <TouchableOpacity
                  style={styles.clearBtn}
                  onPress={() => clearOne(n)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  activeOpacity={0.6}
                >
                  <Text style={styles.clearBtnText}>✕</Text>
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
            {hasMore && (
              <TouchableOpacity style={styles.moreBtn} onPress={loadMore} activeOpacity={0.7}>
                {loadingMore ? (
                  <ActivityIndicator color={TEAL} />
                ) : (
                  <Text style={styles.moreText}>Load more</Text>
                )}
              </TouchableOpacity>
            )}
          </>
        )}
      </ScrollView>

      <Modal
        visible={confirmOpen}
        transparent
        animationType="fade"
        onRequestClose={() => !clearing && setConfirmOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Clear all notifications?</Text>
            <Text style={styles.modalMsg}>This removes every notification from your list.</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalCancel]}
                activeOpacity={0.8}
                disabled={clearing}
                onPress={() => setConfirmOpen(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalConfirm]}
                activeOpacity={0.8}
                disabled={clearing}
                onPress={clearAll}
              >
                {clearing ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalConfirmText}>Clear all</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default Notifications;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4FBFD' },
  content: { padding: wp('4%'), paddingBottom: hp('4%'), flexGrow: 1 },
  card: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: wp('4%'),
    marginBottom: hp('1.4%'),
    borderWidth: 1,
    borderColor: '#E6F0F3',
  },
  cardUnread: { borderColor: TEAL, backgroundColor: '#EAF7FB' },
  icon: { fontSize: wp('5.5%'), marginRight: wp('3%') },
  info: { flex: 1 },
  title: { fontSize: wp('3.9%'), fontWeight: '700', color: '#1A1A1A' },
  body: { fontSize: wp('3.4%'), color: '#5A5A5A', marginTop: hp('0.5%'), lineHeight: wp('5%') },
  time: { fontSize: wp('3%'), color: '#9AA0A6', marginTop: hp('0.6%') },
  clearAllBtn: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('3.5%'),
    paddingVertical: hp('0.7%'),
    marginBottom: hp('1.2%'),
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F3C5C5',
    backgroundColor: '#FDECEC',
  },
  clearAllText: { color: '#D32F2F', fontWeight: '700', fontSize: wp('3.4%') },
  clearBtn: {
    width: wp('6.5%'),
    height: wp('6.5%'),
    borderRadius: wp('3.25%'),
    backgroundColor: '#F1F3F4',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: wp('2%'),
    alignSelf: 'flex-start',
  },
  clearBtnText: { color: '#6B7378', fontSize: wp('3.2%'), fontWeight: '700', lineHeight: wp('3.8%') },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: wp('8%'),
  },
  modalCard: { width: '100%', backgroundColor: '#FFFFFF', borderRadius: 18, padding: wp('5.5%') },
  modalTitle: { fontSize: wp('4.4%'), fontWeight: '700', color: '#1A1A1A', textAlign: 'center' },
  modalMsg: {
    fontSize: wp('3.5%'),
    color: '#5A5A5A',
    textAlign: 'center',
    marginTop: hp('1%'),
    lineHeight: wp('5.2%'),
  },
  modalActions: { flexDirection: 'row', marginTop: hp('2.5%'), gap: wp('3%') },
  modalBtn: {
    flex: 1,
    height: hp('5.8%'),
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancel: { backgroundColor: '#F1F3F4' },
  modalCancelText: { color: '#3C4043', fontWeight: '700', fontSize: wp('3.8%') },
  modalConfirm: { backgroundColor: '#D32F2F' },
  modalConfirmText: { color: '#FFFFFF', fontWeight: '700', fontSize: wp('3.8%') },
  moreBtn: { alignItems: 'center', paddingVertical: hp('1.5%') },
  moreText: { color: TEAL, fontWeight: '700', fontSize: wp('3.8%') },
});
