# Complete Flow Verification - Sidebar Item Categories

## API Response Structure
From `/getitemslist` (called for each shop):
```json
{
  "item_id": 123,
  "item_name": "Aashirvaad Atta",
  "sub_category_name": "Atta",        // ← This is the key field
  "category_name": "daily essentials",
  "rating": 4.2,
  "quantities": [
    {
      "id": "q1",
      "measurement_type": "5 kg",
      "selling_price": 299,
      "actual_price": 399,
      "discount_percentage": 25
    }
  ]
}
```

## Data Flow

### Step 1: Item Fetching (GroceryItems.jsx useEffect)
```javascript
const withTables = shopList.filter(s => s.shop_items_tb_nm);  // Shops 75 & 79
Promise.all(
  withTables.map(s =>
    getItemsList(s.shop_items_tb_nm, s.shop_id)  // Fetch items from each shop
      .then(list => list.map(it => ({ ...it, shop_id: it.shop_id ?? s.shop_id })))
  )
).then(lists => {
  const combined = lists.flat().map(toProductCard);  // ← Convert to product cards
  setApiItems(combined);
})
```

### Step 2: Item Mapping (toProductCard function)
```javascript
const toProductCard = it => ({
  // ...other fields...
  category: it.sub_category_name || it.category_name || '',  // ← Maps here
});
```

Result: Each product now has `product.category = "Atta"`, `"Rice"`, etc.

### Step 3: Sidebar Generation (filterGroups useMemo)
```javascript
const filterGroups = useMemo(() => {
  if (!products || products.length === 0) return [];
  
  const map = new Map();
  products.forEach(product => {
    const subCat = product.category || '';  // ← Reads the category field
    if (!subCat) return;
    
    if (!map.has(subCat)) {
      map.set(subCat, { name: subCat, items: [] });
    }
    map.get(subCat).items.push(product);
  });
  
  // Returns: [ { name: "Atta", ... }, { name: "Rice", ... }, { name: "Dal", ... } ]
  return Array.from(map.values()).map(g => ({
    name: g.name,
    itemIds: g.items.map(i => i.id),
  }));
}, [products]);
```

### Step 4: Sidebar Entries
```javascript
const sideEntries = [
  { id: 'ALL', label: 'All', uri: null },
  { id: 'Atta', label: 'Atta', uri: null },
  { id: 'Rice', label: 'Rice', uri: null },
  { id: 'Dal', label: 'Dal', uri: null },
  { id: 'Spices', label: 'Spices', uri: null },
  // ... more categories
];
```

### Step 5: Grid Filtering
```javascript
const gridItems =
  activeFilter === ALL_ID || !activeGroup
    ? products  // Show all products
    : products.filter(p => p.category === activeFilter);  // Filter by category
```

## Example Scenario

### When User Clicks "Grocery" Category

**Input:**
- Shops: 75, 79
- Category: "Grocery"

**API Calls:**
1. `/getshoplist` with `shopIds="75,79"` → Returns shop info for shops 75 & 79
2. `/getitemslist` for shop 75 → Returns 10 items with various sub_category_name
3. `/getitemslist` for shop 79 → Returns 12 items with various sub_category_name

**Sample Items from Both Shops:**
```
Shop 75:
- Aashirvaad Atta (sub_category_name: "Atta")
- Daawat Rice (sub_category_name: "Rice")
- Toor Dal (sub_category_name: "Dal")

Shop 79:
- MDH Spices (sub_category_name: "Spices")
- Fortune Oil (sub_category_name: "Oil")
- Aashirvaad Atta (sub_category_name: "Atta")  ← Duplicate category
- Basmati Rice (sub_category_name: "Rice")
```

**Sidebar Generated:**
- All (22 items)
- Atta (2 items)
- Rice (2 items)
- Dal (1 item)
- Spices (1 item)
- Oil (1 item)

**User Clicks "Atta":**
- Grid shows 2 Atta products from both shops

## Verification Checklist
- ✅ `toProductCard` maps `it.sub_category_name` → `category`
- ✅ `filterGroups` groups by `product.category`
- ✅ `sideEntries` displays distinct categories
- ✅ Grid filtering uses `p.category === activeFilter`
- ✅ "All" shows all products from both shops
- ✅ Category filters show only items of that sub-category
