import { Alert } from 'react-native';

// Water is an exclusive cart: adding a non-water item while water tins are in
// the cart (or vice versa) prompts to clear first.
//
// `onResult` is optional and reports whether the item actually reached the
// cart. The clear-cart prompt answers asynchronously, so a return value can't
// carry that outcome — callers that need to act on a successful add (the water
// Instant flow, which then opens the cart) pass this instead. It is NOT called
// when the customer cancels the prompt: cancelling is a deliberate choice, not
// a failure, and must leave the existing cart untouched and nothing navigated.
export const createGuardedAdd = ({ cart = {}, onAdd, onClear }) => (item, variant, onResult) => {
  const incomingWater = (item.category || '') === 'Water';
  const entries = Object.values(cart);
  const conflict = entries.some(
    e => ((e.item.category || '') === 'Water') !== incomingWater,
  );
  if (conflict) {
    Alert.alert(
      'Clear cart?',
      'Your cart has water items. Do you want to clear the cart and add this item?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'OK',
          onPress: () => {
            onClear && onClear();
            const added = onAdd ? onAdd(item, variant) : false;
            onResult && onResult(!!added);
          },
        },
      ],
    );
    return undefined;
  }
  const added = onAdd ? onAdd(item, variant) : false;
  onResult && onResult(!!added);
  return added;
};
