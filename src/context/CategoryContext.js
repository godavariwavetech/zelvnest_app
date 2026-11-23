// Global store for canonical categories from getGrocerySubCategories and Food category
// Maps sub_category_id -> canonical sub_category_name ("grocery", "meat", "vegetables", "snacks")
// Plus "food" for food items

let categoryMapping = {};

export function setCategoryMap(subCategories = []) {
  categoryMapping = {};
  if (Array.isArray(subCategories)) {
    subCategories.forEach(cat => {
      if (cat && cat.sub_category_id && cat.sub_category_name) {
        categoryMapping[cat.sub_category_id] = cat.sub_category_name;
      }
    });
  }
}

export function getCategoryName(item = {}) {
  if (!item || typeof item !== 'object') return '';
  
  const subCatId = item.sub_category_id;
  let name = '';
  
  // Look up the canonical name by sub_category_id
  if (subCatId && categoryMapping[subCatId]) {
    name = categoryMapping[subCatId];
  }
  // If no mapping found, check if it's explicitly marked as food
  else if (item.category === 'Food' || item.category_name === 'Food' || item.is_food) {
    name = 'food';
  }
  
  if (name && typeof name === 'string') {
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  return '';
}
