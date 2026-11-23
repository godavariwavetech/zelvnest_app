# Banner Click Flow - Sidebar Categories Display

## Overview
When you click on the banner in `GroceryHomeScreen`, it opens `GroceryProductsScreen` (also called `DailyNeedsCategories`) which displays a left sidebar with categories. This document explains which API calls are used.

## User Action
User clicks the banner image in GroceryHomeScreen

## Flow

### Step 1: Banner Click Handler
**File:** `src/Screens/DailyNeedsScreens/GroceryHomeScreen.jsx`

```jsx
<BannerCarousel
  banners={mainBanners}
  fallback={everydayEssentials}
  imageStyle={styles.banner}
  onPress={() => openProducts(null)}  // ← Click handler
  dotColor={TEAL}
/>
```

**Handler Function:**
```jsx
const openProducts = catId => {
  setSelectedCategory(catId);
  setShowProducts(true);  // ← Opens GroceryProductsScreen modal
};
```

### Step 2: Modal Opens - GroceryProductsScreen
**File:** `src/Screens/DailyNeedsScreens/GroceryHomeScreen.jsx`

```jsx
<GroceryProductsScreen
  visible={showProducts}
  categoryId={GROCERY_CATEGORY_ID}       // = 2 (daily essentials)
  locationId={LOCATION_ID}               // = 1
  onClose={() => setShowProducts(false)}
  // ... other props
/>
```

### Step 3: Component Mount - API Calls
**File:** `src/Screens/DailyNeedsScreens/DailyNeedsCategories.jsx`

When the modal opens and `visible=true`, the `useEffect` hook runs two API calls:

#### API Call 1: Get All Items
```javascript
getItemsList(ITEMS_TABLE, 0)
  .then(list => {
    console.log('[DailyNeeds] loaded %d item(s) across all shops', list.length);
    if (!cancelled) setAllItems(list.map(toProduct));
  })
```

**Parameters:**
- `ITEMS_TABLE` = `'z_daily_essentials_item_lst_t'` (shared daily-essentials table)
- `0` = shop_id (0 means every shop - combined items from all shops)

**API Endpoint:** `POST /getitemslist`

**Response:** Array of items with fields:
```json
[
  {
    "item_id": 1,
    "item_name": "Aashirvaad Atta",
    "sub_category_id": 88,
    "sub_category_name": "Atta",
    "item_image": "...",
    "quantities": [ { "selling_price": 299, ... } ]
  },
  {
    "item_id": 2,
    "item_name": "Daawat Rice",
    "sub_category_id": 89,
    "sub_category_name": "Rice",
    "item_image": "...",
    "quantities": [ { "selling_price": 199, ... } ]
  },
  // ... more items
]
```

**Purpose:** Get all daily-essentials items to extract distinct sub-categories for sidebar

---

#### API Call 2: Get Shop Sub-Categories
```javascript
getShopSubCategories(categoryId, locationId)
  .then(list => {
    if (cancelled) return;
    const m = {};
    list.forEach(s => {
      m[String(s.sub_category_id)] = s.sub_category_image;
    });
    setSubImages(m);
  })
```

**Parameters:**
- `categoryId` = 2 (daily essentials)
- `locationId` = 1

**API Endpoint:** `POST /getshopsubcategorylist`

**Response:** Array of subcategories that have shops at this location
```json
[
  {
    "sub_category_id": 88,
    "sub_category_name": "Atta",
    "sub_category_image": "https://godavariwave.in/...",
    "shop_id": "75,79"
  },
  {
    "sub_category_id": 89,
    "sub_category_name": "Rice",
    "sub_category_image": "https://godavariwave.in/...",
    "shop_id": "75,79"
  },
  // ... more subcategories
]
```

**Purpose:** Get sub-category images for the sidebar icons

---

### Step 4: Build Sidebar Categories
**File:** `src/Screens/DailyNeedsScreens/DailyNeedsCategories.jsx`

After items are loaded, the sidebar categories are built:

```javascript
const categories = [{ id: ALL_ID, label: 'All' }];
const seenCats = new Set();

(allItems || []).forEach(p => {
  const key = String(p.sub_category_id);
  if (p.sub_category_id != null && !seenCats.has(key)) {
    seenCats.add(key);
    categories.push({ 
      id: p.sub_category_id, 
      label: p.sub_category_name || 'Others' 
    });
  }
});

// Map categories to sidebar display format
const sideEntries = categories.map(c => ({
  id: c.id,
  label: c.label,
  uri: c.id === ALL_ID ? null : (subImages[String(c.id)] ? { uri: subImages[String(c.id)] } : null),
}));
```

**Result:**
```javascript
[
  { id: 'ALL', label: 'All', uri: null },
  { id: 88, label: 'Atta', uri: { uri: 'https://...' } },
  { id: 89, label: 'Rice', uri: { uri: 'https://...' } },
  // ... more categories
]
```

### Step 5: Display Sidebar
The sidebar is rendered with these categories as clickable items.

---

## API Calls Summary

| Call # | API Endpoint | Parameters | Purpose |
|--------|---|---|---|
| 1 | `/getitemslist` | table: `z_daily_essentials_item_lst_t`, shop_id: `0` | Get all daily-essentials items |
| 2 | `/getshopsubcategorylist` | category_id: `2`, location_id: `1` | Get subcategory images |

## Data Flow Diagram

```
User Clicks Banner
        ↓
openProducts(null) called
        ↓
setShowProducts(true)
        ↓
GroceryProductsScreen modal opens
        ↓
useEffect fires (visible = true)
        ↓
    ┌─────────────────────────────────┐
    │                                 │
    ↓                                 ↓
getItemsList()                  getShopSubCategories()
(API Call 1)                    (API Call 2)
    ↓                                 ↓
Get all items with                Get subcategory
sub_category_name                 images
    ↓                                 ↓
    └────────────────┬────────────────┘
                     ↓
        Build sidebar categories from:
        - Distinct sub_category_name from items
        - Images from subImages map
                     ↓
        Display sidebar in modal:
        [All] [Atta] [Rice] [Dal] [Spices]
                     ↓
        User clicks category → Filter grid
```

## Key Points

1. **Two separate API calls** are made:
   - `getItemsList()` - Gets the items (includes sub_category_name)
   - `getShopSubCategories()` - Gets the sub-category images

2. **Source of Sidebar Categories:**
   - Distinct `sub_category_name` values FROM the items (Call 1)
   - NOT from Call 2 - that's only for images

3. **Data Used:**
   - **Sidebar Labels:** From `item.sub_category_name` (Call 1)
   - **Sidebar Images:** From `subImages` map built from Call 2

4. **Table Used:**
   - `z_daily_essentials_item_lst_t` - Shared daily-essentials table (shop_id = 0)
   - Contains items from ALL shops combined

5. **Comparison with GroceryItems:**
   - GroceryItems (for specific categories): Calls `/getshoplist` → `/getitemslist` per shop
   - DailyNeedsCategories (banner click): Calls `/getitemslist` (all shops) + `/getshopsubcategorylist`

## Code Location

**Main Flow:**
- `GroceryHomeScreen.jsx` lines 527-535 - Banner carousel
- `GroceryHomeScreen.jsx` lines 422-425 - openProducts function
- `GroceryHomeScreen.jsx` lines 549-560 - GroceryProductsScreen invocation

**API Calls:**
- `DailyNeedsCategories.jsx` lines 194-219 - useEffect with API calls
- `DailyNeedsCategories.jsx` lines 207 - getItemsList call
- `DailyNeedsCategories.jsx` lines 207 - getShopSubCategories call

**Category Building:**
- `DailyNeedsCategories.jsx` lines 221-229 - Build categories from items

## Summary

When you click the banner in GroceryHomeScreen:

1. ✅ Opens DailyNeedsCategories modal
2. ✅ Calls `getItemsList()` to get all daily-essentials items (includes sub_category_name)
3. ✅ Calls `getShopSubCategories()` to get subcategory images
4. ✅ Extracts distinct `sub_category_name` from items
5. ✅ Builds sidebar with "All" + all distinct categories
6. ✅ Uses images from `getShopSubCategories()` for icons
7. ✅ Displays clickable sidebar with categories
8. ✅ User clicks category to filter items in grid
