import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import ScreenHeader from '../../components/ScreenHeader';
import { LoadingState, ErrorState, EmptyState } from '../../components/DataState';
import { getCustomerNotifications, markNotificationsRead } from '../../api/notifications';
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
  moreBtn: { alignItems: 'center', paddingVertical: hp('1.5%') },
  moreText: { color: TEAL, fontWeight: '700', fontSize: wp('3.8%') },
});
