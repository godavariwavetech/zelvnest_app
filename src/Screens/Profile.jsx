import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ScrollView,
} from 'react-native';
import LinearGradient from '../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useLanguage } from '../context/LanguageContext';
import { getProfile } from '../api/profile';
import { getUnreadNotificationCount } from '../api/notifications';

// Teal theme (matches the Daily Needs palette used across the app).
const TEAL = '#0E7C9D';
const BADGE_BG = '#DCF1F8';
const CHEVRON = '#9AA0A6';

const backIcon = require('../assets/icons/back.png');
const editIcon = require('../assets/icons/edit.png');

// Each row renders a teal icon from assets/profileIcons inside a light-teal
// badge. Address has no matching asset, so it falls back to an emoji glyph.
const MENU = [
  { key: 'account', label: 'My Account', image: require('../assets/profileIcons/profileIcon.png') },
  { key: 'subscription', label: 'My Subscription', image: require('../assets/profileIcons/mySubsIcon.png') },
  { key: 'address', label: 'Address', image: require('../assets/profileIcons/location.png')},
  { key: 'wishlist', label: 'Wishlist', image: require('../assets/profileIcons/wishlist.png') },
  { key: 'help', label: 'Help & Support', image: require('../assets/profileIcons/customerCare.png') },
  { key: 'about', label: 'About Us', image: require('../assets/profileIcons/aboutUs.png') },
  { key: 'terms', label: 'Terms & Conditions', image: require('../assets/profileIcons/terms.png') },
  { key: 'privacy', label: 'Privacy Policy', image: require('../assets/profileIcons/privacy.png') },
  { key: 'settings', label: 'Settings', image: require('../assets/profileIcons/settings.png') },
];

const ChevronRight = () => (
  // Dependency-free ">" drawn from two rotated bars.
  <View style={styles.chevron}>
    <View style={styles.chevronBarTop} />
    <View style={styles.chevronBarBottom} />
  </View>
);

const MenuRow = ({ item, onPress, t }) => (
  <TouchableOpacity
    style={styles.row}
    activeOpacity={0.7}
    onPress={() => onPress?.(item.key)}
  >
    <View style={styles.rowBadge}>
      {item.image ? (
        <Image source={item.image} style={styles.rowBadgeImg} resizeMode="contain" />
      ) : (
        <Text style={styles.rowBadgeIcon}>{item.icon}</Text>
      )}
    </View>
    <Text style={styles.rowLabel}>{t(`profile.${item.key}`)}</Text>
    <ChevronRight />
  </TouchableOpacity>
);

/**
 * Profile screen (matches the Profile mockup).
 * Gradient header with avatar + name, followed by a scrollable menu list.
 *
 * @param {object}   props
 * @param {string}   [props.name]   Display name shown under the avatar.
 * @param {string}   [props.phone]  Phone number shown under the name.
 * @param {object}   [props.customer] Signed-in customer, used to re-read the
 *   saved name from the server.
 * @param {function} [props.onSelect] Called with a menu key when a row is tapped.
 * @param {function} [props.onBack]   Called when the header back arrow is tapped.
 * @param {function} [props.onCustomerUpdate] Called with the fields this screen
 *   refreshed, so the rest of the app picks up the same values.
 * @param {number}   [props.initialScrollOffset] Menu offset to restore on mount.
 *   Tapping a row unmounts this screen (App.tsx swaps in the sub-screen), so
 *   without this the list always comes back at the top.
 * @param {function} [props.onScrollOffsetChange] Reports the current offset so
 *   the parent can hand it back the next time this screen mounts.
 */
const Profile = ({
  name,
  phone,
  customer,
  onSelect,
  onBack,
  onCustomerUpdate,
  initialScrollOffset = 0,
  onScrollOffsetChange,
}) => {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const customerId = customer?.customer_id ?? customer?.id;

  // Restoring the menu offset after a round trip through a profile option.
  const scrollRef = useRef(null);
  // The offset to restore is fixed at mount: `initialScrollOffset` keeps
  // updating as we report scrolling back up, and reacting to that would fight
  // the user mid-gesture.
  const offsetToRestore = useRef(initialScrollOffset);
  const restored = useRef(false);

  // Jump to the saved offset once the list has a content size to scroll within
  // (scrollTo before that is clamped to 0). `animated: false` lands it on the
  // first commit, so there is no visible jump.
  const restoreScroll = useCallback(() => {
    if (restored.current) return;
    const y = offsetToRestore.current;
    if (!y || y <= 0) {
      restored.current = true;
      return;
    }
    scrollRef.current?.scrollTo({ y, animated: false });
    restored.current = true;
  }, []);

  // `name` comes from the session snapshot, which can predate the name actually
  // being saved (it is written at first login, or edited from another device).
  // Re-read the row so the header never shows "Complete your profile" for a
  // customer who does have a name on file.
  const [serverProfile, setServerProfile] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (!customerId) return undefined;
    getProfile(customerId)
      .then(row => {
        if (cancelled || !row) return;
        setServerProfile(row);
      })
      .catch(e => console.log('[PROFILE] getProfile error:', e.message));
    return () => {
      cancelled = true;
    };
  }, [customerId]);

  // Red dot on the bell while the customer has unread notifications. This screen
  // remounts when coming back from the Notifications screen, so it re-checks then.
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let cancelled = false;
    if (!customerId) return undefined;
    getUnreadNotificationCount(customerId)
      .then(count => {
        if (!cancelled) setUnread(count);
      })
      .catch(e => console.log('[PROFILE] unread count error:', e.message));
    return () => {
      cancelled = true;
    };
  }, [customerId]);

  // Push a name we learned here back up, so the Profile menu and anything else
  // reading the session agree without needing a restart. Reported once per
  // value: the parent's handler is usually an inline arrow, so without the ref
  // this effect would re-run (harmlessly, but needlessly) on every render.
  const reportedName = useRef(null);
  useEffect(() => {
    const serverName = String(serverProfile?.customer_name || '').trim();
    if (!serverName) return;
    if (serverName === String(name || '').trim()) return;
    if (reportedName.current === serverName) return;
    reportedName.current = serverName;
    onCustomerUpdate?.({ customer_name: serverName });
  }, [serverProfile, name, onCustomerUpdate]);

  const displayName =
    String(serverProfile?.customer_name || '').trim() || String(name || '').trim();
  const displayPhone =
    String(phone || '').trim() || String(serverProfile?.customer_mobile_number || '').trim();

  // A new user hasn't filled their profile yet, so there's no saved name. Show a
  // "Complete your profile" prompt instead that deep-links to My Account.
  const profileComplete = !!displayName;

  const handleBack = useCallback(() => {
    if (onBack) {
      onBack();
    }
  }, [onBack]);

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

      {/* Header (outside ScrollView to ensure back button always responds) */}
      <LinearGradient
        colors={['#CDEFFA', '#9AD6E8']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.header, { paddingTop: insets.top + hp('1.5%') }]}
      >
        <View style={styles.header1}>
          <TouchableOpacity 
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={handleBack}
          >
            <Image source={backIcon} style={styles.backArrow} resizeMode="contain" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            My Profile
          </Text>
          <TouchableOpacity
            style={styles.bellBtn}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={() => onSelect?.('notifications')}
          >
            <Text style={styles.bellIcon}>🔔</Text>
            {unread > 0 && <View style={styles.bellDot} />}
          </TouchableOpacity>
        </View>

        <LinearGradient
          colors={['#3BA7CC', '#1E6F96']}
          style={styles.avatar}
        >
          {/* Person silhouette drawn with Views (head + shoulders). */}
          <View style={styles.avatarHead} />
          <View style={styles.avatarBody} />
        </LinearGradient>

        {profileComplete ? (
          <Text style={styles.name}>{displayName}</Text>
        ) : (
          <TouchableOpacity
            style={styles.completeRow}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => onSelect?.('account')}
          >
            <Text style={styles.completeText}>{t('profile.complete')}</Text>
            <Image source={editIcon} style={styles.pencil} resizeMode="contain" />
          </TouchableOpacity>
        )}
        <Text style={styles.phone}>{displayPhone}</Text>
      </LinearGradient>

      {/* Scrollable menu list */}
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={restoreScroll}
        onScroll={e => onScrollOffsetChange?.(e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
      >
        {/* Menu list */}
        <View style={styles.list}>
          {MENU.map(item => (
            <MenuRow key={item.key} item={item} onPress={onSelect} t={t} />
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

export default Profile;

const AVATAR = wp('22%');

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F4FBFD',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: hp('12%'),
  },

  // Header
  header: {
    alignItems: 'center',
    paddingBottom: hp('3%'),
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  header1: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    paddingBottom: hp('3%'),
    paddingTop: hp('2%'),
    justifyContent: 'flex-start',
    width: wp('100%'),
    zIndex: 10,
  },

  headerTitle: {
    alignSelf: 'flex-start',
    marginLeft: wp('5%'),
    fontSize: wp('5.5%'),
    fontWeight: '700',
    color: TEAL,
  },

  bellBtn: {
    marginLeft: 'auto',
    padding: wp('1%'),
  },
  bellIcon: {
    fontSize: wp('6.5%'),
  },
  bellDot: {
    position: 'absolute',
    top: wp('0.5%'),
    right: wp('0.8%'),
    width: wp('3%'),
    height: wp('3%'),
    borderRadius: wp('1.5%'),
    backgroundColor: '#E53935',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  backArrow: {
    height: wp('5%'),
    width: wp('8%'),
    tintColor: TEAL,
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    marginTop: hp('1.5%'),
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  avatarHead: {
    width: AVATAR * 0.3,
    height: AVATAR * 0.3,
    borderRadius: AVATAR * 0.15,
    backgroundColor: '#FFFFFF',
    marginBottom: AVATAR * 0.06,
  },
  avatarBody: {
    width: AVATAR * 0.6,
    height: AVATAR * 0.34,
    borderTopLeftRadius: AVATAR * 0.3,
    borderTopRightRadius: AVATAR * 0.3,
    backgroundColor: '#FFFFFF',
  },
  name: {
    marginTop: hp('1.2%'),
    fontSize: wp('5%'),
    fontWeight: '700',
    color: TEAL,
  },
  completeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: hp('1.2%'),
  },
  completeText: {
    fontSize: wp('4.4%'),
    fontWeight: '700',
    color: '#000000',
  },
  pencil: {
    width: wp('4.2%'),
    height: wp('4.2%'),
    marginLeft: wp('1.8%'),
    tintColor: '#000000',
  },
  phone: {
    marginTop: 2,
    fontSize: wp('3.5%'),
    color: TEAL,
  },

  // Menu list
  list: {
    paddingHorizontal: wp('4%'),
    paddingTop: hp('2%'),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: hp('1.6%'),
    paddingHorizontal: wp('4%'),
    marginBottom: hp('1.4%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  rowBadge: {
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: wp('2.4%'),
    backgroundColor: BADGE_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBadgeIcon: {
    fontSize: wp('4.4%'),
  },
  rowBadgeImg: {
    width: wp('5%'),
    height: wp('5%'),
  },
  rowLabel: {
    flex: 1,
    marginLeft: wp('3.5%'),
    fontSize: wp('3.9%'),
    fontWeight: '500',
    color: '#2A2F33',
  },

  // Chevron ">"
  chevron: {
    width: wp('3%'),
    height: wp('4%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronBarTop: {
    position: 'absolute',
    width: wp('2.4%'),
    height: 2,
    borderRadius: 2,
    backgroundColor: CHEVRON,
    transform: [{ rotate: '45deg' }, { translateY: -wp('0.75%') }],
  },
  chevronBarBottom: {
    position: 'absolute',
    width: wp('2.4%'),
    height: 2,
    borderRadius: 2,
    backgroundColor: CHEVRON,
    transform: [{ rotate: '-45deg' }, { translateY: wp('0.75%') }],
  },
});
