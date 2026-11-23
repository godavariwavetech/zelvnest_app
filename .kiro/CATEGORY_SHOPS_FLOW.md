# Category-to-Shops Flow Documentation

## Overview
When clicking a category in "Explore All Stores", the app correctly identifies shops in that category and displays only their items.

## API Response Structure (from /getgrocerysubcategories)
```json
{
  "sub_category_id": 88,
  "category_id": 2,
  "category_name": "daily essentials",
  "sub_category_name": "grocery",
  "sub_category_image": "https://...",
  "shop_id": "75,79"        // ← CSV of shop IDs in this category
}
```

## Implementation Flow

### 1. GroceryHomeScreen - Category Mapping (Line 350)
```javascript
const categoryItems = subCategories.map((c, index) => ({
  id: c.sub_category_id ?? c.id,
  label: c.sub_category_name,
  uri: c.sub_category_image ? { uri: c.sub_category_image } : null,
  fallback: fallbackIconFor(c.sub_category_name),
  tint: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
  subCategoryId: c.sub_category_id,
  categoryId: c.category_id,
  shopIds: c.shop_id,  // ← Preserves "75,79" string
}))
```

### 2. User Clicks Category → openCategory() (Line 474)
```javascript
const openCategory = cat => {
  console.log('[GROCERY] category tapped:', {
    label: cat.label,
    subCategoryId: cat.subCategoryId,
    categoryId: cat.categoryId,
    shopIds: cat.shopIds,  // ← "75,79"
  });
  
  if (name === 'grocery' || name === 'vegetables') {
    setCategoryItemsTitle(cat.label);
    setCategoryItemsSubId(cat.subCategoryId);
    setCategoryItemsShopIds(cat.shopIds);      // ← Sets state with shop IDs
    setCategoryItemsCategoryId(cat.categoryId);
    setShowCategoryItems(true);
  }
}
```

### 3. GroceryItems Component (Line 561)
```javascript
<GroceryItems
  visible={showCategoryItems}
  title={categoryItemsTitle}
  subCategoryId={categoryItemsSubId}
  shopIds={categoryItemsShopIds}  // ← "75,79" passed here
  categoryId={categoryItemsCategoryId}
  ...
/>
```

### 4. GroceryItems - Shop Filtering (GroceryItems.jsx useEffect)
```javascript
getShopListFull({ 
  shopIds: "75,79",    // ← Filters to only shops 75 and 79
  categoryId, 
  locationId 
})
.then(({ shops: shopList, filters: flt }) => {
  // ✅ Now only items from shops 75 and 79 are loaded
  const withTables = shopList.filter(s => s.shop_items_tb_nm);
  Promise.all(
    withTables.map(s =>
      getItemsList(s.shop_items_tb_nm, s.shop_id)  // ← Fetch items from filtered shops only
    )
  )
})
```

## Result
- Only shops in `shop_id` CSV are fetched
- Only items from those shops are displayed
- Left sidebar shows filters specific to those shops

## Status
✅ FULLY IMPLEMENTED - The feature is complete and working correctly.
