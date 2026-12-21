// Water is ordered separately; Food & Treats can share a cart with Daily Needs.
// Lines are tagged by the screen that adds them: WaterTins sets category
// 'Water', FoodShopItems sets category 'Food'.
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
  mixed: 'Food & Daily Needs',
};

export const cartKindLabel = kind => LABELS[kind] || 'other';

// True when `item` can't join a cart whose lines are `entries` ({ item } shape).
export const conflictsWithCart = (entries, item) => {
  const incomingIsWater = cartKindOf(item) === 'water';
  return entries.some(e => (cartKindOf(e.item) === 'water') !== incomingIsWater);
};

export const hasWaterCartConflict = entries =>
  entries.some(e => cartKindOf(e.item) === 'water') &&
  entries.some(e => cartKindOf(e.item) !== 'water');

// The cart kind for conflict prompts; mixed means Food & Treats plus Daily Needs.
export const cartKindInCart = entries => {
  const kinds = new Set(entries.map(entry => cartKindOf(entry.item)));
  if (kinds.size > 1) return 'mixed';
  return kinds.size ? kinds.values().next().value : null;
};
