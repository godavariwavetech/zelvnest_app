# API Calls Reference - Daily Needs Screens

## Quick Reference Table

| Screen | Trigger | API Call 1 | API Call 2 | Sidebar Source |
|--------|---------|-----------|-----------|-----------------|
| **DailyNeedsCategories** (Banner) | Click banner | `getItemsList()` shop_id=0 | `getShopSubCategories()` | Items' sub_category_name |
| **GroceryItems** (Explore Category) | Click "Grocery" | `getShopListFull()` | `getItemsList()` per shop | Items' sub_category_name* |
| **CategoryShops** (Other Category) | Click "Meat" | `getShopListFull()` | N/A | Shop-level filters |

*New implementation from earlier task

---

## Detailed Breakdown

### 1. DailyNeedsCategories (Banner Click)

**When:** User clicks banner in GroceryHomeScreen
**File:** `DailyNeedsCategories.jsx`
**Component:** GroceryProductsScreen (import name)

**API Call 1:**
```javascript
getItemsList('z_daily_essentials_item_lst_t', 0)
```
- Endpoint: `/getitemslist`
- table: `z_daily_essentials_item_lst_t` (shared daily-essentials table)
- shop_id: `0` (means ALL shops combined)
- Returns: Array of items with sub_category_name

**API Call 2:**
```javascript
getShopSubCategories(2, 1)  // categoryId=2, locationId=1
```
- Endpoint: `/getshopsubcategorylist`
- category_id: `2` (daily essentials)
- location_id: `1`
- Returns: Array of subcategories with images

**Sidebar Built From:**
- Distinct `sub_category_name` values from items (Call 1)
- Images from the map created from Call 2

**Result:**
```
Sidebar: [All] [Atta] [Rice] [Dal] [Spices] [Oil] [Salt] [Sugar]
```

---

### 2. GroceryItems (Explore Category - e.g., "Grocery")

**When:** User clicks "Grocery" from "Explore All Stores"
**File:** `GroceryItems.jsx`
**Component:** GroceryItems

**API Call 1:**
```javascript
getShopListFull({ 
  shopIds: "75,79",  // from category's shop_id field
  categoryId: 2, 
  locationId: 1 
})
```
- Endpoint: `/getshoplist`
- Returns: Specific shops (75, 79) + their filters

**API Call 2 (Multiple):**
```javascript
getItemsList(shop.shop_items_tb_nm, shop.shop_id)
// For each shop in the filtered list
```
- Endpoint: `/getitemslist`
- table: Shop's item table name
- shop_id: Specific shop ID (75 or 79)
- Returns: Items from that specific shop

**Sidebar Built From:**
- Distinct `product.category` values from items (which comes from item.sub_category_name)
- NO filter images (uri: null)

**Result (New Implementation):**
```
Sidebar: [All] [Atta] [Rice] [Dal] [Spices] [Oil]
```

---

### 3. CategoryShops (Other Categories - e.g., "Meat")

**When:** User clicks "Meat" from "Explore All Stores"
**File:** `CategoryShops.jsx`
**Component:** CategoryShops

**API Call 1:**
```javascript
getShopListFull({ 
  shopIds: "76",     // from category's shop_id field
  categoryId: 2, 
  locationId: 1 
})
```
- Endpoint: `/getshoplist`
- Returns: Shops + their filters (veg, non-veg, etc.)

**API Call 2:** None initially (only when shop is tapped)

**Sidebar Built From:**
- Shop-level filters (veg, non-veg, dairy, etc.)
- NOT item sub-categories

**Result:**
```
Sidebar: [All] [Veg] [Non-Veg] [Dairy Products]
```

---

## API Endpoint Details

### POST /getitemslist

**Parameters:**
```javascript
{
  "shop_items_tb_nm": "z_daily_essentials_item_lst_t",  // Table name
  "shop_id": 0  // or specific shop_id like 75, 79
}
```

**Response:**
```json
{
  "status": 200,
  "data": [
    {
      "item_id": 123,
      "item_name": "Aashirvaad Atta",
      "sub_category_id": 88,
      "sub_category_name": "Atta",
      "item_image": "https://...",
      "item_description": "5kg",
      "rating": 4.2,
      "quantities": [
        {
          "id": "q1",
          "measurement_type": "5kg",
          "selling_price": 299,
          "actual_price": 399
        }
      ]
    }
  ]
}
```

---

### POST /getshoplist

**Parameters:**
```javascript
{
  "shop_id": "75,79",  // CSV of shop IDs or 0 for all
  "category_id": 2,
  "location_id": 1,
  "shop_latitude": -34.397,
  "shop_longitude": 150.644
}
```

**Response:**
```json
{
  "status": 200,
  "data": [
    [
      {
        "shop_id": "75",
        "shop_name": "Grocery Store A",
        "shop_rating": 4.5,
        "shop_items_tb_nm": "z_shop_75_items_t",
        "distance": "2.5 km"
      }
    ],
    [
      {
        "id": 1,
        "filter_name": "Veg",
        "GROUP_CONCAT(shop_id)": "75,79"
      }
    ]
  ]
}
```

---

### POST /getshopsubcategorylist

**Parameters:**
```javascript
{
  "category_id": 2,
  "location_id": 1
}
```

**Response:**
```json
{
  "status": 200,
  "data": [
    {
      "id": 1,
      "shop_id": "75,79",
      "sub_category_id": 88,
      "sub_category_name": "Atta",
      "sub_category_image": "https://...",
      "category_id": 2
    },
    {
      "id": 2,
      "shop_id": "75,79",
      "sub_category_id": 89,
      "sub_category_name": "Rice",
      "sub_category_image": "https://...",
      "category_id": 2
    }
  ]
}
```

---

## Comparison Chart

### Sidebar Generation Method

| Component | Method | Source |
|-----------|--------|--------|
| DailyNeedsCategories | Extract distinct `sub_category_name` from items | Items from Call 1 |
| GroceryItems (NEW) | Extract distinct `product.category` from items | Items from Call 1-2 |
| CategoryShops | Use filter rows returned by `/getshoplist` | Call 1 filters array |

### Items Table Used

| Component | Table | Shop ID |
|-----------|-------|---------|
| DailyNeedsCategories | `z_daily_essentials_item_lst_t` | 0 (all shops) |
| GroceryItems | Individual shop tables | Specific (75, 79, etc.) |
| CategoryShops | Individual shop tables | Specific (76, etc.) |

### Performance Characteristics

| Component | API Calls | Items Fetched | Sidebar Size |
|-----------|-----------|---------------|--------------|
| DailyNeedsCategories | 2 | All daily-essentials (all shops) | ~20 categories |
| GroceryItems (Grocery) | 3+ (1 getShopListFull + 2 getItemsList) | From 2 shops only | ~10 categories |
| CategoryShops (Meat) | 1 (getShopListFull) | 0 (until shop tapped) | ~5-8 filters |

---

## Code File Locations

### API Definitions
- `src/api/catalog.js` - getItemsList, getShopListFull
- `src/api/categories.js` - getShopSubCategories, getSubCategories

### Component Files
- `src/Screens/DailyNeedsScreens/GroceryHomeScreen.jsx` - Main screen
- `src/Screens/DailyNeedsScreens/DailyNeedsCategories.jsx` - Banner click screen
- `src/Screens/DailyNeedsScreens/GroceryItems.jsx` - Category items (NEW)
- `src/Screens/DailyNeedsScreens/CategoryShops.jsx` - Category shops

---

## When Each Component is Used

### DailyNeedsCategories
```
Flow: GroceryHomeScreen → Click Banner → DailyNeedsCategories modal opens
Use Case: Browse all daily-essentials items with sidebar categories
```

### GroceryItems  
```
Flow: GroceryHomeScreen → Explore All Stores → Click "Grocery" → GroceryItems modal opens
Use Case: Browse grocery items from shops 75 & 79 with sidebar categories
```

### CategoryShops
```
Flow: GroceryHomeScreen → Explore All Stores → Click "Meat" → CategoryShops modal opens
Use Case: Browse shops first, then tap a shop to see its items
```

---

## Summary

**For Banner Click (DailyNeedsCategories):**
1. **API Call 1:** `getItemsList('z_daily_essentials_item_lst_t', 0)`
2. **API Call 2:** `getShopSubCategories(2, 1)`
3. **Sidebar Source:** Distinct sub_category_name from items

**Key Difference from GroceryItems:**
- DailyNeedsCategories uses shared `z_daily_essentials_item_lst_t` table (shop_id = 0)
- GroceryItems uses individual shop item tables (shop_id = 75, 79, etc.)
