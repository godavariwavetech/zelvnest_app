# Quick Answer - Sidebar Categories Display on Banner Click

## Your Question
"Which call are we using to display the categories on the sidebar that comes when we click on the GroceryHomeScreen's banner?"

## Quick Answer

**Two API calls are made:**

### Call 1: Get Items (Main Source of Sidebar)
```javascript
getItemsList('z_daily_essentials_item_lst_t', 0)
```
- **Endpoint:** `/getitemslist`
- **Purpose:** Get ALL daily-essentials items from ALL shops
- **Returns:** Items with `sub_category_name` field
- **Usage:** Extract distinct `sub_category_name` → Creates sidebar categories

### Call 2: Get Sub-Category Images
```javascript
getShopSubCategories(2, 1)
```
- **Endpoint:** `/getshopsubcategorylist`
- **Purpose:** Get sub-category images for sidebar icons
- **Returns:** Sub-categories with image URLs
- **Usage:** Map images to each sidebar category

---

## The Key Answer

**The sidebar categories come from `getItemsList()` - specifically from the distinct `sub_category_name` values in the items.**

The images come from `getShopSubCategories()`.

---

## Visual Flow

```
User Clicks Banner
        ↓
DailyNeedsCategories opens
        ↓
Call 1: getItemsList('z_daily_essentials_item_lst_t', 0)
        ↓
Get response with items:
  - item_name: "Aashirvaad Atta", sub_category_name: "Atta"
  - item_name: "Daawat Rice", sub_category_name: "Rice"
  - item_name: "Toor Dal", sub_category_name: "Dal"
  - ... more items
        ↓
Extract distinct sub_category_name values: ["Atta", "Rice", "Dal", ...]
        ↓
Call 2: getShopSubCategories(2, 1)
        ↓
Get images for each category
        ↓
Build and display sidebar:
  [All] [Atta] [Rice] [Dal] [Spices] [Oil]
```

---

## Code Reference

**File:** `src/Screens/DailyNeedsScreens/DailyNeedsCategories.jsx`
**Lines:** 194-219

```javascript
useEffect(() => {
  if (!visible) return undefined;
  let cancelled = false;
  setAllItems(null);
  setActiveSubId(ALL_ID);
  
  // CALL 1: Get items
  getItemsList(ITEMS_TABLE, 0)  // ← Main source for sidebar
    .then(list => {
      console.log('[DailyNeeds] loaded %d item(s) across all shops', list.length);
      if (!cancelled) setAllItems(list.map(toProduct));
    });
  
  // CALL 2: Get sub-category images
  getShopSubCategories(categoryId, locationId)  // ← Source for icons
    .then(list => {
      if (cancelled) return;
      const m = {};
      list.forEach(s => {
        m[String(s.sub_category_id)] = s.sub_category_image;
      });
      setSubImages(m);
    });
    
  return () => { cancelled = true; };
}, [visible, categoryId, locationId]);

// SIDEBAR BUILT FROM CALL 1 ITEMS:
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
```

---

## Key Details

| Detail | Value |
|--------|-------|
| Component | DailyNeedsCategories.jsx |
| Main API Call | `getItemsList()` |
| Table Used | `z_daily_essentials_item_lst_t` |
| Shop ID | 0 (all shops combined) |
| Secondary API Call | `getShopSubCategories()` |
| Sidebar Source | Distinct `sub_category_name` from items |
| Icon Source | Images from `getShopSubCategories()` |

---

## Comparison with GroceryItems

For comparison, when you click "Grocery" from "Explore All Stores", the sidebar is built differently:

| Aspect | Banner Click (DailyNeedsCategories) | Category Click (GroceryItems) |
|--------|--------|---------|
| API Call 1 | `getItemsList('z_daily_essentials_item_lst_t', 0)` | `getShopListFull({shopIds: "75,79", ...})` |
| API Call 2 | `getShopSubCategories()` | `getItemsList()` per shop |
| Sidebar Source | Items' sub_category_name | Items' sub_category_name (new) |
| Table Used | Shared table (shop_id=0) | Individual shop tables |
| Shops Included | All shops | Specific shops (75, 79) |

---

## Related Documentation

For more detailed information, see:
- **BANNER_CLICK_FLOW.md** - Complete flow diagram and explanation
- **API_CALLS_REFERENCE.md** - All API calls in the app
- **DailyNeedsCategories.jsx** - Source code (lines 194-229)

---

## TL;DR

**Single Answer:**

The sidebar categories displayed when clicking the banner come from the **`sub_category_name` field of items returned by `getItemsList('z_daily_essentials_item_lst_t', 0)`**.

The images come from a second call: **`getShopSubCategories(2, 1)`**.

Both are called together in the `useEffect` hook when the modal opens.
