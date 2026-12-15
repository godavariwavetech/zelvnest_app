import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import ScreenHeader from '../../components/ScreenHeader';
import { LoadingState, ErrorState, EmptyState } from '../../components/DataState';
import { getNotifications } from '../../api/notifications';
import { DEFAULT_LOCATION_ID } from '../../api/config';

const TEAL = '#0E7C9D';

const Notifications = ({ onBack, location, address }) => {
  const locationId =
    location?.id ?? location?.location_id ?? address?.location_id ?? DEFAULT_LOCATION_ID;

  const [items, setItems] = useState(null); // null = loading
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(false);
      setItems(await getNotifications(locationId));
    } catch (e) {
      console.log('[Notifications] load error:', e.message);
      setError(true);
    } finally {
      setRefreshing(false);
    }
  }, [locationId]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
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
          items.map((n, i) => (
            <View key={n.id ?? i} style={styles.card}>
              <Text style={styles.icon}>🔔</Text>
              <View style={styles.info}>
                <Text style={styles.title}>{n.notification_title}</Text>
                {!!n.notification_description && (
                  <Text style={styles.body}>{n.notification_description}</Text>
                )}
              </View>
            </View>
          ))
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
  icon: { fontSize: wp('5.5%'), marginRight: wp('3%') },
  info: { flex: 1 },
  title: { fontSize: wp('3.9%'), fontWeight: '700', color: '#1A1A1A' },
  body: { fontSize: wp('3.4%'), color: '#5A5A5A', marginTop: hp('0.5%'), lineHeight: wp('5%') },
});
