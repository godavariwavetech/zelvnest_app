import { cartKindInCart, conflictsWithCart, hasWaterCartConflict } from '../src/utils/cartKind';

const food = { item: { category: 'Food' } };
const water = { item: { category: 'Water' } };
const grocery = { item: { category: 'Grocery' } };

test('Food & Treats can share an order with Daily Needs', () => {
  expect(conflictsWithCart([grocery], food.item)).toBe(false);
  expect(conflictsWithCart([food], grocery.item)).toBe(false);
  expect(hasWaterCartConflict([food, grocery])).toBe(false);
});

test('Water remains separate from Food & Treats and Daily Needs', () => {
  expect(conflictsWithCart([water], food.item)).toBe(true);
  expect(conflictsWithCart([food, grocery], water.item)).toBe(true);
  expect(hasWaterCartConflict([water, grocery])).toBe(true);
  expect(cartKindInCart([food, grocery])).toBe('mixed');
});
