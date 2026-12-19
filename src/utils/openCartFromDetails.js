import { Platform } from 'react-native';

// How long iOS takes to slide a closing modal away.
const IOS_MODAL_CLOSE_MS = 600;

/**
 * Open the cart from a product details page.
 *
 * Both are modals opened by the same parent screen. iOS shows only one of those
 * at a time and silently ignores the second, so the details page has to be gone
 * before the cart can appear. Android stacks them.
 */
export function openCartFromDetails(closeDetails, openCart) {
  if (Platform.OS !== 'ios') {
    openCart?.();
    return;
  }
  closeDetails?.();
  setTimeout(() => openCart?.(), IOS_MODAL_CLOSE_MS);
}
