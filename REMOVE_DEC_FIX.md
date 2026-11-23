# Fix for Cross Icon and Minus Button Not Working

## Problem Analysis

The remove (✕) and decrement (-) buttons in DailyNeedsCart were not working because:

1. Items were being stored in cart with key: `item_id || name || id`
2. But when trying to remove/decrement, the wrong key was being passed
3. The CartContext couldn't find the item with that key, so nothing happened

## Root Cause

In CartContext's `add` operation:
```javascript
const primaryId = item.item_id || item.name || item.id;
// Item stored as prev[primaryId]
```

But in DailyNeedsCart's CartItemRow, we were using `item.id` which is now `item_name`, not matching the primary key.

## Solution Applied

### 1. CartItemRow onDec and onRemove handlers (BOTH instances)

Changed from complex logic to simple key matching:

```javascript
onDec={() => {
  if (onDec) {
    // Use the same key that CartContext uses: item_id || name || id
    const decKey = item.item_id || item.name || item.id;
    onDec(decKey);
  }
}}

onRemove={() => {
  if (onRemove) {
    // Use the same key that CartContext uses: item_id || name || id
    const remKey = item.item_id || item.name || item.id;
    onRemove(remKey);
  }
}}
```

This ensures we're passing the EXACT SAME KEY that CartContext used when storing the item.

### 2. handleDecAddMore function

Updated to use the correct key hierarchy:

```javascript
const handleDecAddMore = p => {
  if (isMultiVariant(p)) {
    const baseKey = p.item_id || p.name || p.id;
    const entry = entries.find(e => {
      const eKey = e.item.item_id || e.item.name || e.item.id;
      return String(e.item.id).startsWith(`${baseKey}::`) || String(eKey) === String(baseKey);
    });
    if (entry) {
      const compositeKey = `${baseKey}-${entry.quantity?.id || entry.item.quantities?.[0]?.id}`;
      onDec && onDec(compositeKey);
    }
  } else {
    // Single variant: use the same key that CartContext uses
    const decKey = p.item_id || p.name || p.id;
    onDec && onDec(decKey);
  }
};
```

## Why This Fixes It

**Before:** User clicks minus
→ CartItemRow calls `onDec(item.id)` where `item.id` = "Aashirvaad Atta"
→ CartContext looks for `prev["Aashirvaad Atta"]` but item is stored as `prev[123]` (item_id)
→ Key not found, nothing happens ❌

**After:** User clicks minus
→ CartItemRow calls `onDec(item.item_id || item.name || item.id)` where `item.item_id` = 123
→ CartContext looks for `prev[123]` and finds it
→ Quantity decremented, item removed when qty = 0 ✅

## Key Fields That Must Be Present

Every item object must have ONE of these for the key to work:
- `item_id` (backend identifier, preferred)
- `name` (fallback)
- `id` (last resort)

Both `toGroceryProduct` and `toAddMoreCard` include `item_id`, so this should work for all items.

## Testing

1. Add item from GroceryHomeScreen carousel
2. Open cart
3. Click minus button → Item quantity should decrease
4. Click X button → Item should be removed
5. Add item from "Add More" section
6. Click minus button → Item quantity should decrease
7. Click X button → Item should be removed
