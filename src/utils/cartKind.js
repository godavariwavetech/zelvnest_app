// Which kind of order a cart line belongs to. Water plant, Food & Treats and
// regular Daily Needs products must each be ordered on their own, so a cart
// may only ever hold one kind. Lines are tagged by the screen that adds them:
// WaterTins sets category 'Water', FoodShopItems sets category 'Food'.
export const cartKindOf = item => {
  const category = item?.category || '';
  if (category === 'Water') return 'water';
  if (category === 'Food') return 'food';
  return 'other';
};

const LABELS = {
  water: 'water plant',
  food: 'Food & Treats',
  other: 'Daily Needs',
};

export const cartKindLabel = kind => LABELS[kind] || 'other';

// True when `item` can't join a cart whose lines are `entries` ({ item } shape).
export const conflictsWithCart = (entries, item) => {
  const incoming = cartKindOf(item);
  return entries.some(e => cartKindOf(e.item) !== incoming);
};

// The kind currently in the cart (first line), for the prompt text.
export const cartKindInCart = entries => (entries.length ? cartKindOf(entries[0].item) : null);
