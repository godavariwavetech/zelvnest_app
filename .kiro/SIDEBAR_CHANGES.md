# GroceryItems Sidebar Filter Update

## Problem
The sidebar in `GroceryItems` was showing shop-level filters (veg, non-veg, dairy, etc.) instead of showing the distinct item sub-categories (Atta, Rice, Dal, Spices, etc.) from the products.

## Solution
Changed the sidebar to be generated from distinct `sub_category_name` values of the actual items in the shops, not from the `/getshoplist` filters.

## Changes Made

### File: `src/Screens/DailyNeedsScreens/GroceryItems.jsx`

#### Before (Old Implementation)
```javascript
// Built from shop-level filters returned by /getshoplist
const filterGroups = useMemo(() => {
  const scoped = categoryShopIds.size > 0;
  const map = new Map();
  (filters || []).forEach(f => {
    if (!f.filter_name) return;
    const ids = (f.shopIds || []).map(String);
    const relevant = scoped ? ids.filter(id => categoryShopIds.has(id)) : ids;
    if (scoped && relevant.length === 0) return;
    const g = map.get(f.filter_name) || { name: f.filter_name, shopIds: new Set() };
    relevant.forEach(id => g.shopIds.add(id));
    map.set(f.filter_name, g);
  });
  return Array.from(map.values()).map(g => {
    const shopIdList = Array.from(g.shopIds);
    const shop = shops.find(s => shopIdList.includes(String(s.shop_id)));
    return { name: g.name, shopIds: shopIdList, uri: shop?.shop_image || null };
  });
}, [filters, shops, categoryShopIds]);

// Grid filtering by shop ids
const gridItems = products.filter(p => activeGroup.shopIds.includes(String(p.shopId)));
```

#### After (New Implementation)
```javascript
// Built from distinct item.category (sub_category_name) values
const filterGroups = useMemo(() => {
  if (!products || products.length === 0) return [];
  
  const map = new Map();
  products.forEach(product => {
    const subCat = product.category || '';
    if (!subCat) return;
    
    if (!map.has(subCat)) {
      map.set(subCat, { name: subCat, items: [] });
    }
    map.get(subCat).items.push(product);
  });
  
  return Array.from(map.values()).map(g => ({
    name: g.name,
    itemIds: g.items.map(i => i.id),
  }));
}, [products]);

// Grid filtering by item category
const gridItems = products.filter(p => p.category === activeFilter);
```

## Result

### Before
Sidebar showed shop-level filters like:
- All
- Veg
- Non-Veg
- Dairy Products

### After
Sidebar now shows item sub-categories like:
- All
- Atta
- Rice
- Dal
- Spices
- Sugar
- Oil
- etc.

## Dependencies Removed
- Removed dependency on `filters` (shop-level filters)
- Removed dependency on `categoryShopIds` 
- Removed dependency on `shops`
- Now only depends on `products` which contains the actual items with their sub_category_name values

## How It Works

1. User clicks "Grocery" subcategory from Explore All Stores
2. `GroceryItems` loads items from shops 75 & 79 via `getItemsList()`
3. Each item from the API has a `sub_category_name` field (e.g., "Atta", "Rice")
4. These are mapped to `product.category` in `toProductCard()`
5. `filterGroups` now extracts all distinct `product.category` values
6. Sidebar shows: All, Atta, Rice, Dal, Spices, etc.
7. Clicking a filter shows only items matching that sub-category

## Testing
To verify:
1. Click on "Grocery" category in GroceryHomeScreen
2. Confirm sidebar shows item sub-categories (not shop filters)
3. Click on a sub-category to filter items
4. Verify "All" shows all items from both shops
