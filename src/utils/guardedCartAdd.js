import { Alert } from 'react-native';
import { showCartConflict } from '../components/CartConflictModal';
import { cartKindInCart, cartKindLabel, cartKindOf, conflictsWithCart } from './cartKind';

// Water plant, Food & Treats and regular Daily Needs are exclusive carts: adding
// an item of a different kind than the ones already in the cart prompts to
// clear first, so the customer orders them separately.
//
// `onResult` is optional and reports whether the item actually reached the
// cart. The clear-cart prompt answers asynchronously, so a return value can't
// carry that outcome — callers that need to act on a successful add (the water
// Instant flow, which then opens the cart) pass this instead. It is NOT called
// when the customer cancels the prompt: cancelling is a deliberate choice, not
// a failure, and must leave the existing cart untouched and nothing navigated.
export const createGuardedAdd = ({ cart = {}, onAdd, onClear }) => (item, variant, onResult) => {
  const entries = Object.values(cart);
  if (conflictsWithCart(entries, item)) {
    const inCartKind = cartKindInCart(entries);
    const inCart = cartKindLabel(inCartKind);
    const incoming = cartKindLabel(cartKindOf(item));
    const confirm = () => {
      onClear && onClear();
      const added = onAdd ? onAdd(item, variant) : false;
      onResult && onResult(!!added);
    };
    const message = `Your cart has ${inCart} items. ${incoming} items can't be ordered together with them, so they need to be ordered separately.`;
    const shown = showCartConflict({
      message,
      inCart: inCartKind,
      inCartLabel: inCart,
      incomingLabel: incoming,
      onConfirm: confirm,
    });
    // No host mounted (should not happen): fall back to the system alert.
    if (!shown) {
      Alert.alert('Order separately', `${message} Clear the cart and add this item?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear & add', onPress: confirm },
      ]);
    }
    return undefined;
  }
  const added = onAdd ? onAdd(item, variant) : false;
  onResult && onResult(!!added);
  return added;
};
