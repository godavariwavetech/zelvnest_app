// Clear Cache (Settings). The native module (android/.../AppCacheModule.kt) removes
// only cached images, cached network responses and temporary files. AsyncStorage —
// login, cart, wishlist, address, language — is never touched from here.
import { Image, NativeModules, Platform } from 'react-native';
import { getBanners } from '../api/banners';
import { getSubCategories } from '../api/categories';
import { DEFAULT_LOCATION_ID } from '../api/config';
import { setCategoryMap } from '../context/CategoryContext';

const DAILY_CATEGORY_ID = 2;

// Only the Android app has the native module.
export const canClearCache = Platform.OS === 'android';

const nativeCache = () => {
  if (!NativeModules.AppCache) throw new Error('AppCache native module is missing from this build');
  return NativeModules.AppCache;
};

/** Size of the clearable cache in bytes. */
export const getCacheSize = async () => nativeCache().getSize();

/** Clears the cache; resolves with the bytes freed. */
export const clearAppCache = async () => nativeCache().clear();

const download = urls =>
  urls.filter(Boolean).forEach(url => Image.prefetch(url).catch(() => {}));

/**
 * After a clear: refresh the category names (the only backend data kept in memory
 * between screens; kept as they are on failure) and start downloading the home banners
 * and category images again, so they are on their way before Home is opened. Home
 * itself refetches all its data from the backend when it opens.
 */
export async function refreshCachedData() {
  const banners = getBanners(DEFAULT_LOCATION_ID).then(list =>
    download(list.map(b => b.banner_image)),
  );
  const categories = getSubCategories(DAILY_CATEGORY_ID, DEFAULT_LOCATION_ID).then(list => {
    if (list.length) setCategoryMap(list);
    download(list.map(c => c.sub_category_image));
  });
  (await Promise.allSettled([banners, categories])).forEach(r => {
    if (r.status === 'rejected') console.log('[CACHE] refresh error:', r.reason?.message);
  });
}

export const formatCacheSize = bytes => {
  if (bytes == null) return '';
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
