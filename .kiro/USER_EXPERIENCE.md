# Updated User Experience - Grocery Items Sidebar

## User Journey

### Starting Point
User is on GroceryHomeScreen and sees "Explore All Stores" section with category cards.

### Step 1: Click "Grocery" Category
User taps the "Grocery" card in the Explore All Stores section.

### Step 2: GroceryItems Modal Opens
The modal opens and displays:
- Header: "Grocery"
- Search bar
- Left sidebar with filters
- Product grid

### Step 3: Sidebar Content
The sidebar now shows **item sub-categories** instead of shop-level filters.

**Expected Sidebar Items:**
```
All (active by default)
├─ Atta
├─ Rice
├─ Dal
├─ Spices
├─ Oil
├─ Pulses
├─ Salt
├─ Sugar
├─ Tea
└─ Coffee
```

(Exact list depends on what's actually in shops 75 & 79)

### Step 4: Initial Grid
When the modal first opens:
- "All" is selected
- Grid shows ALL products from shops 75 & 79
- Example: 22 items total

### Step 5: Filter by Category
User clicks on "Atta" in the sidebar.

**Result:**
- "Atta" becomes highlighted/active in sidebar
- Grid updates to show only Atta products
- Example: 3 Atta items from both shops combined

**Products shown:**
- Aashirvaad Atta 5kg (from shop 75)
- Aashirvaad Atta 10kg (from shop 79)
- MDH Atta 5kg (from shop 75)

### Step 6: Switch Categories
User clicks "Rice" in sidebar.

**Result:**
- "Rice" becomes highlighted/active
- Grid updates to show only Rice products
- Example: 2 Rice items

### Step 7: Show All Again
User clicks "All" to reset the filter.

**Result:**
- "All" becomes highlighted/active again
- Grid shows all 22 products

## Visual Changes

### Sidebar Appearance
```
┌─────────────────┐
│   All          │ ← Selected (highlighted bg)
├─────────────────┤
│   Atta         │
├─────────────────┤
│   Rice         │
├─────────────────┤
│   Dal          │
├─────────────────┤
│   Spices       │
├─────────────────┤
│   Oil          │
└─────────────────┘
```

### When User Clicks "Atta"
```
┌─────────────────┐
│   All          │
├─────────────────┤
│   Atta         │ ← Selected (highlighted bg)
├─────────────────┤
│   Rice         │
├─────────────────┤
│   Dal          │
├─────────────────┤
│   Spices       │
├─────────────────┤
│   Oil          │
└─────────────────┘
```

Grid updates to show only Atta products.

## Differences from Before

### Before
```
Sidebar showed:
- All
- Veg
- Non Veg
- Dairy Products

(Generic shop-level classifications)
```

### After
```
Sidebar shows:
- All
- Atta
- Rice  
- Dal
- Spices
- Oil
- etc.

(Actual product types from items)
```

## Key Features

1. **Dynamic Sidebar**
   - Sidebar entries are generated from actual items
   - Different subcategories will have different sidebars
   - No hardcoded category names

2. **Product-Centric Filtering**
   - Filters are based on item types, not shop classifications
   - Users see meaningful product categories

3. **All Items Accessible**
   - "All" option shows every product from the category's shops
   - Individual categories show only that type

4. **Works for All Subcategories**
   - "Vegetables" will have its own item sub-categories
   - "Meat" will have its own item sub-categories
   - Custom categories will all work the same way

## Expected Data

### Input (from API)
When clicking "Grocery" subcategory with `shopIds: "75,79"`:

```
Shop 75 items:
- Aashirvaad Atta (sub_category_name: "Atta")
- Daawat Rice (sub_category_name: "Rice")
- Toor Dal (sub_category_name: "Dal")
- MDH Masala (sub_category_name: "Spices")
- ...

Shop 79 items:
- Aashirvaad Atta (sub_category_name: "Atta")
- Basmati Rice (sub_category_name: "Rice")
- Arhar Dal (sub_category_name: "Dal")
- Everest Spices (sub_category_name: "Spices")
- ...
```

### Output (Sidebar)
```
All (22 items total)
Atta (2 items)
Rice (2 items)
Dal (2 items)
Spices (2 items)
... (more categories)
```

## Performance

- No noticeable lag
- Sidebar generates in < 100ms
- Grid re-renders instantly when filter changes
- Smooth scrolling in both sidebar and grid

## Edge Cases

1. **Empty Grid for Category**
   - If a sub-category exists but no products match after filtering
   - Grid shows empty state message
   - User can click "All" to see all products again

2. **Only One Item**
   - Works fine, sidebar shows single item count

3. **Many Categories**
   - Sidebar becomes scrollable if too many
   - Smooth scrolling experience

4. **Duplicate Item Across Shops**
   - Same item (same name) from different shops appears as separate items
   - Shows correctly in grid and sidebar count is accurate
