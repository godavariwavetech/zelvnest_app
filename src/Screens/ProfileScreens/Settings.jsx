import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Switch, TouchableOpacity, Image } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const backIcon = require('../../assets/icons/back.png');
const TEAL = '#0E7C9D';

// Static preference toggles. Each starts with a sensible default; state is local
// (no persistence yet) so the switches are interactive in the UI.
const PREFERENCES = [
  { key: 'push', label: 'Push Notifications', desc: 'Order updates and delivery alerts', value: true },
  { key: 'offers', label: 'Offers & Promotions', desc: 'Deals, coupons and new arrivals', value: true },
  { key: 'email', label: 'Email Updates', desc: 'Receipts and account emails', value: false },
  { key: 'location', label: 'Location Access', desc: 'Show nearby stores and accurate delivery', value: true },
  { key: 'dark', label: 'Dark Mode', desc: 'Use a darker app theme', value: false },
];

const SettingRow = ({ item, value, onToggle, divider }) => (
  <View style={[styles.row, divider && styles.rowDivider]}>
    <View style={styles.rowInfo}>
      <Text style={styles.rowLabel}>{item.label}</Text>
      {!!item.desc && <Text style={styles.rowDesc}>{item.desc}</Text>}
    </View>
    <Switch
      value={value}
      onValueChange={onToggle}
      trackColor={{ false: '#D4DEE1', true: '#9ED9E6' }}
      thumbColor={value ? TEAL : '#F4F4F4'}
    />
  </View>
);

const LinkRow = ({ label, value, divider, onPress }) => (
  <TouchableOpacity
    style={[styles.row, divider && styles.rowDivider]}
    activeOpacity={0.7}
    onPress={onPress}
    disabled={!onPress}
  >
    <Text style={styles.rowLabel}>{label}</Text>
    <View style={styles.rowRight}>
      {!!value && <Text style={styles.rowValue}>{value}</Text>}
      <Text style={styles.chevron}>›</Text>
    </View>
  </TouchableOpacity>
);

const Settings = ({ onBack }) => {
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs] = useState(() =>
    PREFERENCES.reduce((acc, p) => ({ ...acc, [p.key]: p.value }), {}),
  );
  const toggle = key => setPrefs(prev => ({ ...prev, [key]: !prev[key] }));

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
            Settings
          </Text>
        </View>
      </LinearGradient>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Preferences */}
        <Text style={styles.groupTitle}>Preferences</Text>
        <View style={styles.card}>
          {PREFERENCES.map((p, i) => (
            <SettingRow
              key={p.key}
              item={p}
              value={prefs[p.key]}
              onToggle={() => toggle(p.key)}
              divider={i < PREFERENCES.length - 1}
            />
          ))}
        </View>

        {/* General */}
        <Text style={styles.groupTitle}>General</Text>
        <View style={styles.card}>
          <LinkRow label="Language" value="English" divider />
          <LinkRow label="Country / Region" value="India" divider />
          <LinkRow label="Clear Cache" value="12.4 MB" divider />
          <LinkRow label="App Version" value="1.0.0" />
        </View>

        {/* About */}
        <Text style={styles.groupTitle}>About</Text>
        <View style={styles.card}>
          <LinkRow label="Rate ZelVNest" divider />
          <LinkRow label="Share the App" />
        </View>

        <Text style={styles.footer}>ZelVNest v1.0.0</Text>
      </ScrollView>
    </View>
  );
};

export default Settings;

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
  content: { padding: wp('4%'), paddingBottom: hp('4%') },
  groupTitle: {
    fontSize: wp('3.6%'),
    fontWeight: '800',
    color: '#6A7A7F',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: hp('0.9%'),
    marginTop: hp('0.6%'),
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: wp('4%'),
    marginBottom: hp('1.8%'),
    borderWidth: 1,
    borderColor: '#E6F0F3',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: hp('1.6%'),
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEF4F6',
  },
  rowInfo: { flex: 1, paddingRight: wp('3%') },
  rowLabel: {
    fontSize: wp('3.9%'),
    fontWeight: '600',
    color: '#1A2A2E',
  },
  rowDesc: {
    fontSize: wp('3.2%'),
    color: '#8A9AA0',
    marginTop: 2,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowValue: {
    fontSize: wp('3.5%'),
    color: '#6A7A7F',
    marginRight: wp('2%'),
  },
  chevron: {
    fontSize: wp('6%'),
    color: '#9FB4BA',
  },
  footer: {
    fontSize: wp('3.2%'),
    color: '#9FB4BA',
    textAlign: 'center',
    marginTop: hp('0.5%'),
  },
});
