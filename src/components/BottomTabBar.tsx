import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useLanguage } from '../context/LanguageContext';

const homeIcon = require('../assets/icons/home.png');

export type TabKey = 'home' | 'orders' | 'profile';

// Palette (teal primary matches the app theme).
const ACTIVE = '#0E7C9D';
const ACTIVE_PILL = '#CDEDF7';
const INACTIVE = '#9AA0A6';

type IconProps = { color: string; size: number };

// ---- Dependency-free line icons (tint via `color`) ------------------------

const HomeIcon = ({ color, size }: IconProps) => (
  <Image
    source={homeIcon}
    style={{ width: size, height: size, tintColor: color }}
    resizeMode="contain"
  />
);

// Shopping bag outline -> "My orders".
const OrdersIcon = ({ color, size }: IconProps) => (
  <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'flex-end' }}>
    <View
      style={{
        width: size * 0.42,
        height: size * 0.3,
        borderWidth: 2,
        borderColor: color,
        borderBottomWidth: 0,
        borderTopLeftRadius: size * 0.22,
        borderTopRightRadius: size * 0.22,
        marginBottom: -2,
      }}
    />
    <View
      style={{
        width: size * 0.74,
        height: size * 0.56,
        borderWidth: 2,
        borderColor: color,
        borderRadius: size * 0.12,
      }}
    />
  </View>
);

// Person outline -> "Profile".
const ProfileIcon = ({ color, size }: IconProps) => (
  <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <View
      style={{
        width: size * 0.38,
        height: size * 0.38,
        borderRadius: size * 0.19,
        borderWidth: 2,
        borderColor: color,
        marginBottom: size * 0.06,
      }}
    />
    <View
      style={{
        width: size * 0.68,
        height: size * 0.32,
        borderWidth: 2,
        borderColor: color,
        borderBottomWidth: 0,
        borderTopLeftRadius: size * 0.34,
        borderTopRightRadius: size * 0.34,
      }}
    />
  </View>
);

const TABS: { key: TabKey; label: string; Icon: (p: IconProps) => React.JSX.Element }[] = [
  { key: 'home', label: 'Home', Icon: HomeIcon },
  { key: 'orders', label: 'My orders', Icon: OrdersIcon },
  { key: 'profile', label: 'Profile', Icon: ProfileIcon },
];

// The iPhone home indicator only needs part of its safe area kept clear; using
// all of it leaves an empty band under the tabs.
const bottomPadding = (insetBottom: number) =>
  Math.max(Platform.OS === 'ios' ? insetBottom - 14 : insetBottom, 10);

type Props = {
  active: TabKey;
  onChange: (key: TabKey) => void;
};

/**
 * Reusable bottom tab bar (matches bottomTabImg.jpeg).
 * Floats at the bottom and highlights the active tab as a teal pill.
 */
/**
 * Height the bar actually occupies on screen.
 *
 * The bar is `position: absolute; bottom: 0`, so it sits OVER whatever screen
 * is mounted rather than taking layout space. Any screen underneath it has to
 * add this much bottom padding or its last element ends up behind the bar and
 * cannot be reached. Mirrors the bar's own box below: paddingTop + the tab row
 * (the taller of icon / label line, plus its vertical padding) + paddingBottom.
 */
export const useBottomTabBarHeight = () => {
  const insets = useSafeAreaInsets();
  const iconSize = wp('4%');
  const labelLine = wp('3.4%') * 1.3; // fontSize * approx line-height
  const rowHeight = Math.max(iconSize, labelLine) + hp('0.9%') * 2;
  return hp('1.2%') + rowHeight + bottomPadding(insets.bottom);
};

const BottomTabBar = ({ active, onChange }: Props) => {
  const insets = useSafeAreaInsets();
  const iconSize = wp('4%');
  const { t } = useLanguage();

  return (
    <View style={[styles.bar, { paddingBottom: bottomPadding(insets.bottom) }]}>
      {TABS.map(({ key, label, Icon }) => {
        const isActive = active === key;
        const color = isActive ? ACTIVE : INACTIVE;

        return (
          <TouchableOpacity
            key={key}
            style={[styles.tab, isActive && styles.tabActive]}
            activeOpacity={0.8}
            onPress={() => onChange(key)}
          >
            <Icon color={color} size={iconSize} />
            <Text
              style={[styles.label, { color }, isActive && styles.labelActive]}
              numberOfLines={1}
            >
              {t(`tab.${key}`) || label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

export default BottomTabBar;

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#FFFFFF',
    paddingTop: hp('1.2%'),
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 12,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: '#389cbb',
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp('0.9%'),
    paddingHorizontal: wp('3%'),
    borderRadius: 30,
  },
  tabActive: {
    backgroundColor: ACTIVE_PILL,
    paddingHorizontal: wp('4%'),
  },
  label: {
    fontSize: wp('3.4%'),
    fontWeight: '600',
    marginLeft: wp('1.8%'),
  },
  labelActive: {
    fontWeight: '700',
  },
});
