// Central API config for the Zel V Nest app.
//
// Backend listens on port 2409 (see "zelvnest BE/app.js"); customer routes are
// mounted under /public_app (see "zelvnest BE/public_app/routes/public_routes.js").
//
// Base URL by environment:
//   Physical device via `adb reverse tcp:2409 tcp:2409` -> http://localhost:2409/public_app  (current)
//   Android emulator  -> http://10.0.2.2:2409/public_app
//   iOS simulator     -> http://localhost:2409/public_app
//   Physical device over Wi-Fi (no reverse) -> http://192.168.1.6:2409/public_app (PC LAN IP)
//   Postman / desktop -> http://localhost:2409/public_app






// export const BASE_URL = 'http://192.168.1.6:2409/public_app';

// export const BASE_URL = 'https://godavariwave.in:2413/public_app';

// PRODUCTION. Used for release builds and for testing against live data.
// Switch back to this before making a release build.
export const BASE_URL = 'https://zelvnest.com:2414/public_app';
//export const BASE_URL = 'http://192.168.0.112:2409/public_app'; // LOCAL TEST - revert before release
//export const BASE_URL = 'http://192.168.0.122:2409/public_app';

// ACTIVE: LOCAL backend on a physical device via `adb reverse tcp:2409 tcp:2409` (USB).
// `localhost` on the phone is forwarded to this PC by the tunnel, so the backend
// does not need to be on the same Wi-Fi. Keep `npm run tunnel` running.
// export const BASE_URL = 'http://192.168.1.14:2409/public_app';
// export const BASE_URL = 'http://localhost:2409/public_app';

// --- Static test login (for app review / QA) --------------------------------
// Logging in with any number in TEST_LOGINS skips the OTP SMS and always
// accepts that number's fixed OTP. customerLogin creates the account on first use.
// Remove these (and their usage in LoginScreen/OtpScreen) before a public
// production release.
export const TEST_LOGINS = {
  '9988776655': '4321',
  '9988776644': '5678',
};

// Fixed OTP for a test number, or null for a real number.
export const getTestLoginOtp = phone => TEST_LOGINS[phone] || null;





// Android emulator -> the host machine's localhost is reachable at 10.0.2.2.
// export const BASE_URL = 'http://10.0.2.2:2409/public_app';

// Physical device via `adb reverse tcp:2409 tcp:2409` -> localhost maps to the host.
// export const BASE_URL = 'http://localhost:2409/public_app';



// LOCAL backend for a real device on the same network, no adb tunnel needed.
// This is the PC's LAN IPv4 (`ipconfig`); update it if the router assigns a new one.
export const BASE_URL_LAN = 'http://192.168.0.167:2409/public_app';
// export const BASE_URL = BASE_URL_LAN;

export const ENDPOINTS = {
  getUserLoginOtp: '/getuserloginotp', // POST  body: { customer_mobile_number }
  getUserLocation: '/getuserlocation', // POST  body: { location_latitude, location_longitude } -> nearest serviceable location_tbl row
  customerLogin: '/customerlogin',     // POST  body: { customer_mobile_number }
  getLocationCategoryList: '/getlocationctgrylist', // POST  body: {}
  getShopSubCategoryList: '/getshopsubcategorylist', // POST  body: { category_id, location_id }
  getBannersList: '/getbannerslist', // POST  body: { location_id } -> active banners (banners_lst_t) for this location (+ global location_id 0)
  getGrocerySubCategories: '/getgrocerysubcategories', // POST  body: { category_id } -> subcategories from sub_category_tbl
  getGroceryCategoryItemsList: '/getgroucery_category_items_list', // POST  body: { sub_category_id }
  getMainFilters: '/getmainfilters', // POST  body: { sub_category_id } -> master filters (main_filter_tbl)
  getShopList: '/getshoplist',   // POST  body: { shop_id, category_id, location_id, shop_latitude, shop_longitude }
  getItemsList: '/getitemslist', // POST  body: { shop_items_tb_nm, shop_id }
  // Catalog-wide search. One call covers shops AND products (plus categories):
  //   body: { searchterm, location_id }
  //   -> [ { search_text, search_image, id, search_type, search_tagline, table_name } ]
  //   search_type: '1' product | '2' shop | '3' category | '4' sub-category
  searchAllItems: '/search_allitems',
  // Which shops carry a product hit: body: { table_name, search_text, location_id }
  //   -> [ { shop_ids: '12,34', category_id } ]
  getSearchShopList: '/getsearchshoplist',
  // Shops behind a category / sub-category hit: body: { table_name, id, location_id }
  getSearchCategoriesShopList: '/getsearchcategoriesshoplist',
  getSearchSubCategoriesShopList: '/getsearchsubcategoriesshoplist',
  orderPlaced: '/orderplaced', // POST  body: { customer_id, shop_id, item_count, grand_total, sub_order_array, ... } -> creates an order (order_lst_t + sub_orders_items_t)
  getProfile: '/getprofile',     // POST  body: { customer_id } -> { status, data: [row] }
  updateCustomerProfile: '/update_customer_profile', // POST body: { customer_id, customer_name, customer_mobile_number, customer_email, customer_dob, gender, anniversary, iamgeeevnt, pervious_image, image }
  deleteAccount: '/deleteaccount', // POST  body: { user_id }
  getSlotBooking: '/getslot_booking', // POST body: { location_id } -> upcoming delivery slots (slot_timings_t) for today
  getSubscriptionTerms: '/getsubscriptionterms', // GET -> subscription notes / terms shown on the water screen
  getSubscriptionTimeline: '/get_subscription_timeline', // POST body: {} -> active delivery frequencies (subscription_timeline)
  getSubscriptionOrders: '/getsubscripitioin_orders', // POST body: { customer_id } -> that customer's subscriptions (subscription_order_list_t)
  subscriptionOrderPlaced: '/subscription_order_placed', // POST body: { customer_id, item_id, timeline_id, tin_type, water_type, delivery_slot, delivery_address, item_price, ... } -> creates a subscription
  pauseSubscription: '/pause_subscription', // POST body: { customer_id, id, pause_days } -> pauses the next delivery, pushes next_delivery_date ahead
  changeSubscription: '/change_subscription', // POST body: { customer_id, id, tin_type('Normal'|'Premium'), water_type, timeline_id, delivery_slot('10 AM - 11 AM'|'1 PM - 3 PM'), item_price } -> changes the subscription (once/month)
  getSubscriptionHistory: '/getsubscription_history', // POST body: { customer_id, id } -> that subscription's past deliveries (recieved_subscription_order_times_t)
  getSubscriptionSlots: '/get_subscription_slots', // POST body: { location_id } -> { slots[], tin_types[], water_types[], max_pause_days, pause_min_days_before, change_allowed_once_per, book_in_advance_hours }
  getCustomerNotifications: '/getcustomernotifications', // POST body: { customer_id, limit, offset } -> this customer's notification history
  getUnreadNotificationCount: '/getunreadnotificationcount', // POST body: { customer_id } -> { status, data: { unread_count } }
  markCustomerNotificationsRead: '/markcustomernotificationsread', // POST body: { customer_id, id? } -> marks one (id) or all as read
  deleteCustomerNotifications: '/deletecustomernotifications', // POST body: { customer_id, id? } -> clears one (id) or all
  notificationsList: '/notificationslist', // POST body: { location_id } -> [ { id, notification_title, notification_description } ] from notifications_t
  postPlayerId: '/postplayer_id', // POST body: { user_id, player_id } -> upserts the customer's FCM device token in player_ids_list_t (user_type 0 is set server-side)
  getOrderList: '/getorderlist', // POST body: { customer_id, order_id } (order_id 0 = all) -> that customer's orders (order_lst_t + shop info)
  getOrderDetails: '/getorderdetails', // POST body: { order_id } (numeric order_lst_t.id) -> that order's line items (sub_orders_items_t)
  postOrderRating: '/postorderrating', // POST body: { order_id, shop_id, rating, comment } -> writes order_lst_t.order_rating_status/rating_comment, then folds the score into shop_list_t.shop_rating
  // Customer-initiated cancellation. Only succeeds while order_status is still
  // '0' (placed): the controller checks that first and answers status 300 once
  // the vendor has accepted the order.
  cancelOrder: '/cancleorder', // POST body: { order_id, customer_id, order_cancel_msg } (note: backend route spelling)
  // Customer delivery addresses (customer_delivery_address_t). post inserts a new address (or updates when `id` is sent).
  postCustomerAddress: '/post_customer_delivery_address', // POST body: { customer_id, customer_name, customer_mobile_number, address_type, full_address, customer_latitude, customer_longitude, location_id }
  getCustomerAddresses: '/get_customer_delivery_address', // POST body: { customer_id } -> that customer's saved addresses
  deleteCustomerAddress: '/delete_customer_address', // POST body: { id, customer_id }
  // Wishlist (wishlist_t). wishlist_type: '0' = shop, '1' = product/item.
  addWishlist: '/addwishlist',       // POST body: { location_id, wishlist_id, wishlist_type, table_name, customer_id, shop_id } -> { data: OkPacket{ insertId } }
  deleteWishlist: '/deletewishlist', // POST body: { id } (wishlist_t.id)
  getUserWishlist: '/getuserwishlist', // POST body: { customer_id, shop_id } -> rows for that shop
  getUserWishlistFull: '/getuserwishlistfulldata', // POST body: { customer_id, location_id } -> [ shops(type 0), food items(type 1) ]
  // App-wide charge settings (application_table, single row). Already served by the
  // backend; reused here instead of adding an endpoint.
  applicationCommon: '/application_common_api', // POST body: {} -> { status, data: [ { handling_charges, extra_charge, delivery_fixed_charges, donation_charges, gst_percentage, ... } ] }
};

// Temporary customer location until device GPS / getuserlocation is wired up.
// getshoplist filters shops by `HAVING distance < maximum_del_km`, so these must
// be near the test shops or the shop list will come back empty.
// The daily-essentials test shops (grocery/meat/vegetables/waterplant) sit in
// Rajahmundry (~16.998, 81.798, 10 km radius), so use a coordinate near them.
// CHANGE THESE to your real test coordinate if different.
export const USER_LAT = 16.998;
export const USER_LNG = 81.798;
export const DEFAULT_LOCATION_ID = 1;

// Google Maps API key — used for reverse-geocoding device GPS coordinates into a
// human-readable delivery address (see src/api/geocode.js). The key needs the
// "Geocoding API" enabled in the Google Cloud console.
export const GOOGLE_MAPS_API_KEY = 'AIzaSyA3NlJhq9XIJe97ChvDaGB3woeXvtJly3M';

// Origin of the API (scheme://host:port), derived from BASE_URL -> http://192.168.1.6:2409
export const API_ORIGIN = BASE_URL.replace(/\/public_app\/?$/, '');

// Image URLs come back from the backend from two different sources:
//
//   - this node server, as http://localhost:2409/upload_images/... URLs. On a
//     physical device `localhost` is the phone itself, so these must be
//     rewritten to the real API origin or they never load.
//   - an external host, e.g. https://godavariwave.in/zelvnestadmin/upload_images/...
//     (what production actually serves) or https://varadhifood.com/... These
//     must be left exactly as they are.
//
// So only a server-local host is ever swapped. An earlier version of
// resolveImageUrl rewrote the host of EVERY url, which was harmless while
// BASE_URL pointed at localhost but silently broke every category / location /
// profile image the moment BASE_URL was switched to production.
function rewriteLocalHost(url) {
  if (!url || typeof url !== 'string') return url;
  return url.replace(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/i, API_ORIGIN);
}

// Category / location / profile images.
export function resolveImageUrl(url) {
  return rewriteLocalHost(url);
}

// Banner and order-item images (see banners_lst_t). Same rule.
export function resolveBannerImageUrl(url) {
  return rewriteLocalHost(url);
}

// banners_lst_t.banner_type — where each banner is shown in the app.
export const BANNER_TYPE = {
  MAIN: 1,          // main carousel at the top of GroceryHome / Food (split by category)
  HOME_CATEGORY: 2, // HomeScreen's two category cards (daily essentials / food)
  OFFER: 3,         // offer banners below fast-selling / popular restaurants
  HOME_TOP: 4,      // HomeScreen banner below the header, above the category tabs
};

// banners_lst_t.category_id — which tab a banner belongs to (0 = both).
export const BANNER_CATEGORY = {
  FOOD: 1,
  DAILY_ESSENTIALS: 2,
};
