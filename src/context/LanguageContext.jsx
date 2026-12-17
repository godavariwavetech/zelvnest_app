import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// App language (Settings → Language). The choice is saved on the device.
// Screens read strings with `t('key')`; a key missing for the current
// language falls back to English, and a key missing everywhere shows as-is.

const STORAGE_KEY = 'app_language';

export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
];

const STRINGS = {
  en: {
    // Bottom tabs
    'tab.home': 'Home',
    'tab.orders': 'My orders',
    'tab.profile': 'Profile',
    // Profile menu
    'profile.account': 'My Account',
    'profile.subscription': 'My Subscription',
    'profile.address': 'Address',
    'profile.wishlist': 'Wishlist',
    'profile.notifications': 'Notifications',
    'profile.help': 'Help & Support',
    'profile.about': 'About Us',
    'profile.terms': 'Terms & Conditions',
    'profile.privacy': 'Privacy Policy',
    'profile.settings': 'Settings',
    'profile.complete': 'Complete your profile',
    // Settings
    'settings.title': 'Settings',
    'settings.preferences': 'Preferences',
    'settings.general': 'General',
    'settings.about': 'About',
    'settings.push': 'Push Notifications',
    'settings.push.desc': 'Order updates and delivery alerts',
    'settings.offers': 'Offers & Promotions',
    'settings.offers.desc': 'Deals, coupons and new arrivals',
    'settings.email': 'Email Updates',
    'settings.email.desc': 'Receipts and account emails',
    'settings.location': 'Location Access',
    'settings.location.desc': 'Show nearby stores and accurate delivery',
    'settings.dark': 'Dark Mode',
    'settings.dark.desc': 'Use a darker app theme',
    'settings.language': 'Language',
    'settings.chooseLanguage': 'Choose Language',
    'settings.clearCache': 'Clear Cache',
    'settings.clearCache.title': 'Clear App Cache?',
    'settings.clearCache.message':
      'Are you sure you want to clear the application cache? This will remove temporary cached data and refresh the app. Your personal information and saved data will remain safe.',
    'settings.clearCache.cancel': 'Cancel',
    'settings.clearCache.progress': 'Clearing cache...',
    'settings.clearCache.success': 'Cache cleared successfully!',
    'settings.clearCache.errorTitle': 'Could not clear the cache',
    'settings.clearCache.error':
      'Some temporary files could not be removed. Your saved data is safe. Please try again.',
    'settings.version': 'App Version',
    'settings.rate': 'Rate Zel V Nest',
    'settings.share': 'Share the App',
    'settings.shareMessage':
      'Get groceries, daily essentials and food delivered with Zel V Nest. Download the app:',
  },
  te: {
    'tab.home': 'హోమ్',
    'tab.orders': 'నా ఆర్డర్లు',
    'tab.profile': 'ప్రొఫైల్',
    'profile.account': 'నా ఖాతా',
    'profile.subscription': 'నా సబ్‌స్క్రిప్షన్',
    'profile.address': 'చిరునామా',
    'profile.wishlist': 'విష్‌లిస్ట్',
    'profile.notifications': 'నోటిఫికేషన్లు',
    'profile.help': 'సహాయం & మద్దతు',
    'profile.about': 'మా గురించి',
    'profile.terms': 'నిబంధనలు & షరతులు',
    'profile.privacy': 'గోప్యతా విధానం',
    'profile.settings': 'సెట్టింగ్‌లు',
    'profile.complete': 'మీ ప్రొఫైల్‌ను పూర్తి చేయండి',
    'settings.title': 'సెట్టింగ్‌లు',
    'settings.preferences': 'ప్రాధాన్యతలు',
    'settings.general': 'సాధారణం',
    'settings.about': 'గురించి',
    'settings.push': 'పుష్ నోటిఫికేషన్‌లు',
    'settings.push.desc': 'ఆర్డర్ అప్‌డేట్‌లు మరియు డెలివరీ అలర్ట్‌లు',
    'settings.offers': 'ఆఫర్‌లు & ప్రమోషన్‌లు',
    'settings.offers.desc': 'డీల్స్, కూపన్‌లు మరియు కొత్త వస్తువులు',
    'settings.email': 'ఇమెయిల్ అప్‌డేట్‌లు',
    'settings.email.desc': 'రసీదులు మరియు ఖాతా ఇమెయిల్‌లు',
    'settings.location': 'లొకేషన్ యాక్సెస్',
    'settings.location.desc': 'సమీప దుకాణాలు మరియు ఖచ్చితమైన డెలివరీ',
    'settings.dark': 'డార్క్ మోడ్',
    'settings.dark.desc': 'ముదురు థీమ్ ఉపయోగించండి',
    'settings.language': 'భాష',
    'settings.chooseLanguage': 'భాషను ఎంచుకోండి',
    'settings.clearCache': 'కాష్ క్లియర్ చేయండి',
    'settings.clearCache.title': 'యాప్ కాష్ క్లియర్ చేయాలా?',
    'settings.clearCache.message':
      'మీరు ఖచ్చితంగా యాప్ కాష్‌ను క్లియర్ చేయాలనుకుంటున్నారా? ఇది తాత్కాలిక కాష్ డేటాను తొలగించి యాప్‌ను రిఫ్రెష్ చేస్తుంది. మీ వ్యక్తిగత సమాచారం మరియు సేవ్ చేసిన డేటా సురక్షితంగా ఉంటాయి.',
    'settings.clearCache.cancel': 'రద్దు చేయండి',
    'settings.clearCache.progress': 'కాష్ క్లియర్ అవుతోంది...',
    'settings.clearCache.success': 'కాష్ విజయవంతంగా క్లియర్ అయింది!',
    'settings.clearCache.errorTitle': 'కాష్‌ను క్లియర్ చేయలేకపోయాము',
    'settings.clearCache.error':
      'కొన్ని తాత్కాలిక ఫైల్‌లను తొలగించలేకపోయాము. మీ సేవ్ చేసిన డేటా సురక్షితంగా ఉంది. దయచేసి మళ్లీ ప్రయత్నించండి.',
    'settings.version': 'యాప్ వెర్షన్',
    'settings.rate': 'Zel V Nest కి రేటింగ్ ఇవ్వండి',
    'settings.share': 'యాప్‌ను షేర్ చేయండి',
    'settings.shareMessage':
      'Zel V Nest తో కిరాణా, రోజువారీ అవసరాలు మరియు ఆహారాన్ని ఇంటికే పొందండి. యాప్‌ను డౌన్‌లోడ్ చేయండి:',
  },
};

const LanguageContext = createContext({
  lang: 'en',
  setLang: () => {},
  t: key => STRINGS.en[key] ?? key,
});

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState('en');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(saved => {
        if (saved && STRINGS[saved]) setLangState(saved);
      })
      .catch(() => {});
  }, []);

  const setLang = useCallback(code => {
    if (!STRINGS[code]) return;
    setLangState(code);
    AsyncStorage.setItem(STORAGE_KEY, code).catch(() => {});
  }, []);

  const t = useCallback(key => STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key, [lang]);

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
