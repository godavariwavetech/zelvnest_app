import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Image,
  Modal,
  Share,
  Linking,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import LinearGradient from '../../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage, LANGUAGES } from '../../context/LanguageContext';
import {
  canClearCache,
  clearAppCache,
  formatCacheSize,
  getCacheSize,
  refreshCachedData,
} from '../../utils/appCache';

const backIcon = require('../../assets/icons/back.png');
const TEAL = '#0E7C9D';

// Play Store listing (applicationId com.zelvnest in android/app/build.gradle).
const APP_PACKAGE = 'com.zelvnest';
const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${APP_PACKAGE}`;
const PLAY_STORE_APP_URL = `market://details?id=${APP_PACKAGE}`;

// Static preference toggles. Each starts with a sensible default; state is local
// (no persistence yet) so the switches are interactive in the UI.
const PREFERENCES = [
// label/desc are translation keys (see LanguageContext).
  { key: 'push', label: 'settings.push', desc: 'settings.push.desc', value: true },
  { key: 'offers', label: 'settings.offers', desc: 'settings.offers.desc', value: true },
  { key: 'email', label: 'settings.email', desc: 'settings.email.desc', value: false },
  { key: 'location', label: 'settings.location', desc: 'settings.location.desc', value: true },
  // Dark Mode is hidden until the app has a theme system (screens hard-code colors).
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
  const { lang, setLang, t } = useLanguage();
  const [langOpen, setLangOpen] = useState(false);
  const currentLang = LANGUAGES.find(l => l.code === lang) || LANGUAGES[0];

  // Clear Cache: real size on the row, confirm, then clear behind a blocking spinner.
  const [cacheSize, setCacheSize] = useState(null);
  const [clearing, setClearing] = useState(false);
  const clearingRef = useRef(false);

  const loadCacheSize = useCallback(() => {
    if (!canClearCache) return;
    getCacheSize()
      .then(setCacheSize)
      .catch(e => console.log('[SETTINGS] cache size error:', e.message));
  }, []);
  useEffect(loadCacheSize, [loadCacheSize]);

  const runClearCache = async () => {
    // A ref, so a second tap is ignored even before the spinner has rendered.
    if (clearingRef.current) return;
    clearingRef.current = true;
    setClearing(true);
    let cleared = false;
    try {
      await clearAppCache();
      cleared = true;
    } catch (e) {
      console.log('[SETTINGS] clear cache error:', e.message);
    }
    clearingRef.current = false;
    setClearing(false);
    loadCacheSize();
    if (cleared) {
      // In the background: being offline must not turn a cleared cache into a failure.
      refreshCachedData();
      Alert.alert(t('settings.clearCache'), t('settings.clearCache.success'));
    } else {
      Alert.alert(t('settings.clearCache.errorTitle'), t('settings.clearCache.error'));
    }
  };

  const confirmClearCache = () => {
    if (clearingRef.current) return;
    Alert.alert(t('settings.clearCache.title'), t('settings.clearCache.message'), [
      { text: t('settings.clearCache.cancel'), style: 'cancel' },
      { text: t('settings.clearCache'), style: 'destructive', onPress: runClearCache },
    ]);
  };

  // Share the app's Play Store link through the system share sheet.
  const shareApp = () => {
    Share.share({ message: `${t('settings.shareMessage')} ${PLAY_STORE_URL}` }).catch(() => {});
  };

  // Open the Play Store app on our listing; fall back to the web page.
  const rateApp = () => {
    Linking.openURL(PLAY_STORE_APP_URL).catch(() => Linking.openURL(PLAY_STORE_URL).catch(() => {}));
  };

  // Installed app version (android versionName), read via react-native-version-check.
  // Falls back to react-native-device-info if version-check's native module isn't there.
  // Both libraries are required lazily: until the app is rebuilt their native
  // modules are missing and merely importing them throws.
  let appVersion = '';
  try {
    const VersionCheck = require('react-native-version-check').default;
    appVersion = VersionCheck.getCurrentVersion();
  } catch (e) {
    console.log('[Settings] VersionCheck.getCurrentVersion failed:', e?.message);
  }
  if (!appVersion) {
    try {
      const DeviceInfo = require('react-native-device-info').default;
      appVersion = DeviceInfo.getVersion();
    } catch (e) {
      console.log('[Settings] DeviceInfo.getVersion failed:', e?.message);
    }
  }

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
            {t('settings.title')}
          </Text>
        </View>
      </LinearGradient>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Preferences */}
        {/* <Text style={styles.groupTitle}>{t('settings.preferences')}</Text>
        <View style={styles.card}>
          {PREFERENCES.map((p, i) => (
            <SettingRow
              key={p.key}
              item={{ label: t(p.label), desc: t(p.desc) }}
              value={prefs[p.key]}
              onToggle={() => toggle(p.key)}
              divider={i < PREFERENCES.length - 1}
            />
          ))}
        </View> */}

        {/* General */}
        <Text style={styles.groupTitle}>{t('settings.general')}</Text>
        <View style={styles.card}>
          {/* <LinkRow
            label={t('settings.language')}
            value={currentLang.native}
            divider
            onPress={() => setLangOpen(true)}
          /> */}
          {canClearCache && (
            <LinkRow
              label={t('settings.clearCache')}
              value={formatCacheSize(cacheSize)}
              divider
              onPress={confirmClearCache}
            />
          )}
          <LinkRow label={t('settings.version')} value={appVersion || '-'} />
        </View>

        {/* About: Play Store links, which App Review rejects on iOS. */}
        {Platform.OS === 'android' && (
          <>
            <Text style={styles.groupTitle}>{t('settings.about')}</Text>
            <View style={styles.card}>
              <LinkRow label={t('settings.rate')} divider onPress={rateApp} />
              <LinkRow label={t('settings.share')} onPress={shareApp} />
            </View>
          </>
        )}

        <Text style={styles.footer}>Zel V Nest{appVersion ? ` v${appVersion}` : ''}</Text>
      </ScrollView>

      {/* Clearing cache: blocks the screen (and the back button) until it finishes. */}
      <Modal visible={clearing} transparent animationType="fade" onRequestClose={() => {}}>
        <View style={styles.busyOverlay}>
          <View style={styles.busyCard}>
            <ActivityIndicator size="large" color={TEAL} />
            <Text style={styles.busyText}>{t('settings.clearCache.progress')}</Text>
          </View>
        </View>
      </Modal>

      {/* Language picker */}
      <Modal
        visible={langOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setLangOpen(false)}
      >
        <TouchableOpacity style={styles.sheetOverlay} activeOpacity={1} onPress={() => setLangOpen(false)}>
          <TouchableOpacity activeOpacity={1} onPress={() => {}} style={styles.sheet}>
            <Text style={styles.sheetTitle}>{t('settings.chooseLanguage')}</Text>
            {LANGUAGES.map(l => {
              const selected = l.code === lang;
              return (
                <TouchableOpacity
                  key={l.code}
                  style={[styles.langOption, selected && styles.langOptionSelected]}
                  activeOpacity={0.8}
                  onPress={() => {
                    setLang(l.code);
                    setLangOpen(false);
                  }}
                >
                  <View style={[styles.radio, selected && styles.radioOn]}>
                    {selected && <Text style={styles.radioTick}>✓</Text>}
                  </View>
                  <Text style={styles.langNative}>{l.native}</Text>
                  {l.native !== l.label && <Text style={styles.langLabel}>{l.label}</Text>}
                </TouchableOpacity>
              );
            })}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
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
  busyOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  busyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: hp('3%'),
    paddingHorizontal: wp('8%'),
    alignItems: 'center',
  },
  busyText: {
    marginTop: hp('1.5%'),
    fontSize: wp('3.9%'),
    fontWeight: '600',
    color: '#1A2A2E',
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: wp('5%'),
    paddingTop: 18,
    paddingBottom: hp('4%'),
  },
  sheetTitle: {
    fontSize: wp('4.4%'),
    fontWeight: '700',
    color: '#1A2A2E',
    marginBottom: hp('1.5%'),
  },
  langOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp('1.6%'),
    paddingHorizontal: wp('3%'),
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6F0F3',
    marginBottom: hp('1%'),
  },
  langOptionSelected: {
    borderColor: TEAL,
    backgroundColor: '#EAF7FB',
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#B9C8CC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3%'),
  },
  radioOn: {
    borderColor: TEAL,
    backgroundColor: TEAL,
  },
  radioTick: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  langNative: {
    fontSize: wp('4%'),
    fontWeight: '600',
    color: '#1A2A2E',
  },
  langLabel: {
    fontSize: wp('3.4%'),
    color: '#8A9AA0',
    marginLeft: wp('2%'),
  },
  footer: {
    fontSize: wp('3.2%'),
    color: '#9FB4BA',
    textAlign: 'center',
    marginTop: hp('0.5%'),
  },
});
