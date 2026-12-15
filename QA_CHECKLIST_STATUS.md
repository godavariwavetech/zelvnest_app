# App QA Checklist Status

2026-12-10

## Verdict

15 of the 26 points are done in the code, 5 are partly done, and 6 are not done. Six of your own markers do not match what the code does — `#7`, `#12`, `#17`, `#18`, `#23` and `#24` are still open, and `#17` and `#19` are marked (done) but are not.

Checked against the working tree of `zelvnest_app` on branch `fix/wishlist-ui-daily-needs-status`, plus the `zel_v_nest_backend` routes and the local MySQL schema for anything that depends on the server. Every row below cites the file and line it was read from, so you can open it and confirm.

| Verdict | Count | Points |
| --- | --- | --- |
| Done | 15 | 1, 2, 3, 5, 6, 8, 9, 10, 11, 13, 14, 15, 22, 25, 26 |
| Partly done | 5 | 4, 16, 19, 20, 21 |
| Not done | 6 | 7, 12, 17, 18, 23, 24 |

## The 26 points

| # | Point | Your marker | Verified | Evidence |
| --- | --- | --- | --- | --- |
| 1 | Back button closes the whole app | done | Done | `useHardwareBack` at `App.tsx:147` walks profile → tab → home before letting Android exit; all 32 `<Modal>` screens have `onRequestClose` |
| 2 | Edit profile accepts invalid fields | — | Done | `MyAccount.jsx:191-203` validates name, 10-digit mobile and email. Caveat: email is restricted to `@gmail.com`, so a valid work address is rejected; date of birth has no validation |
| 3 | Dark mode not working | pending / removed | Done as agreed | Row deleted, `Settings.jsx:38`: "hidden until the app has a theme system" |
| 4 | Settings General and About not working | done | Partly | About works — `rateApp` / `shareApp` at `Settings.jsx:140-141`. In General only Language works; Country, Clear Cache and Version have no `onPress` and are inert (`Settings.jsx:132-134`, `disabled={!onPress}` at line 61). Clear Cache shows a hardcoded "12.4 MB" and Version a hardcoded "1.0.0" |
| 5 | 3-dot button in a food shop's items | done | Done | The hero kebab is commented out at `FoodShopItems.jsx:547-549`; no item card renders one |
| 6 | Wishlist button in category-wise | pending | Done | `WishlistHeart` on cards plus a header heart that opens the Wishlist — `GroceryItems.jsx:142,574`, `DailyNeedsCategories.jsx:162,408`, `CategoryShops.jsx:250` |
| 7 | Coupon not working properly | — | Not done | `coupon_upto_price` is used as the minimum order needed to unlock a coupon (`CouponSelectionScreen.jsx:121,132`) and as the discount cap (`DailyNeedsCart.jsx:795`). It cannot be both. `coupon_code_t` has no minimum-order column at all. `coupon_max_price_limit` is never enforced in the cart — `canApplyCoupon` in `api/coupons.js:66` is dead code. Eligibility is scored per shop but the discount is applied to the whole cart |
| 8 | No delivery instruction | — | Done | `DeliveryInstructionsCard` in both carts (`DailyNeedsCart.jsx:1415`, `FoodCart.jsx:373`), sent as `delivery_instructions` and shown back at `DailyEssentailsOrderDetails.jsx:436` |
| 9 | No cancel order | — | Done | `cancelOrder` at `api/orders.js:119` → `/cancleorder`, driven by `CancelOrderModal.jsx` from `DailyEssentailsOrderDetails.jsx:221` |
| 10 | Vendor cancellation not shown as rejected | — | Done | `utils/orderStatus.js:44` maps status 5 to "Rejected", separate from the customer's own 4 → "Cancelled"; used by `OrdersScreen`, the order details screen and the cancel modal |
| 11 | Ordered items still in the cart | done | Done | `clearGroceryCart()` at `DailyNeedsCart.jsx:1060` and `onPlaced={() => foodCart.clear()}` at `FoodShopItems.jsx:734` / `HomeScreen.jsx:394` |
| 12 | Explore-all-stores images cropping | — | Not done | Still `resizeMode="cover"` into a 36% × 24% box — `CategoryShops.jsx:71` with `thumb` / `thumbImg` at lines 453-465, and the same at `RestaurentsList.jsx:84,88`. Cover crops whatever does not match 1.5:1 |
| 13 | No order cancellation for the user | — | Done | Same path as `#9`; the modal collects a reason and posts it as `order_cancel_msg` |
| 14 | Keyboard overlaps the location screen | — | Done | `KeyboardAvoidingView` in `LocationDetails.jsx` and `AddressFormModal.jsx`, with the Save button moved inside the scroll view |
| 15 | Categories search after filter; price sort only | done | Done, with a deviation | Search and sort compose — `GroceryItems.jsx:513-514` sorts the already-searched list. But there are 5 sort options, not price only: Relevance, Price asc, Price desc, Rating, Discount (`GroceryItems.jsx:39-45`) |
| 16 | Edit symbol on the home location | enhancement | Partly | The row is tappable and opens the address screen (`HomeScreen.jsx:236`), but the affordance is a `⌄` chevron at `HomeScreen.jsx:257`, not an edit/pencil icon |
| 17 | Wishlist back returns to home, not the category page | done | Not done | `GroceryItems.jsx:572` calls `onClose()` — destroying the category modal — then opens the Wishlist. Back from there runs `handleProfileBack` at `App.tsx:110`, which does `setTab('home')`. It still lands on Home |
| 18 | Home search misses items from offline shops | enhancement | Not done | The daily-needs home search filters one shop's items only — the shop whose name equals the hardcoded `GROCERY_SHOP_NAME = 'Grocery Super Store'` (`GroceryHomeScreen.jsx:49,341`). No other shop's items are in the list at all, offline or not. The top-level `HomeScreen.jsx` has no search bar |
| 19 | Food category filters, best seller, badge, 3-dots | done | Partly | Item-level 3-dots are gone. Still present: the shop-row `⋮` at `RestaurentsList.jsx:114` and `FoodScreen.jsx:177`, and 5 filter chips — Filter, Veg, Non-Veg, Best Seller, ★ — at `RestaurentsList.jsx:290-310`, none of which has an `onPress`, so they look tappable and do nothing. The same `⋮` is still in `CategoryShops.jsx:99`, `MeatShops.jsx:121`, `WaterStores.jsx:105`, `MeatItems.jsx:163`, `MeatShopItems.jsx:376`, `WaterTins.jsx:293` |
| 20 | No clear / All button after picking from the Menu | — | Partly | The "All" chip exists and clears the pin (`FoodShopItems.jsx:596-599`, `selectCategory` at 488). Two gaps: the whole chip row is hidden when the shop has no `filter_names` (`FoodShopItems.jsx:583`), leaving no way out of the pin; and typing in search does not clear it — the effect returns early at `FoodShopItems.jsx:408` while pinned, contradicting its own comment |
| 21 | Ask for name and optional email after first login | enhancement | Partly | Name is asked and saved — `OtpScreen.jsx:143-149` and `handleSaveName` at 164. Email is never asked; it is posted as `''` at `OtpScreen.jsx:191` |
| 22 | Apply Coupon shown twice in the cart | — | Done | Only one entry point remains — `DailyNeedsCart.jsx:1491`; the second block below it is commented out |
| 23 | How product rating is added | — | Not done | Every rating is read-only with a hardcoded fallback when the backend sends 0 or null — `\|\| 4` at `GroceryItems.jsx:76`, `\|\| 4.2` at `GroceryHomeScreen.jsx:213`, `\|\| 4.5` at `FoodScreen.jsx:194`. Nothing in the app submits a rating, though the backend exposes `/postapprating` and `/postorderrating` |
| 24 | Cart shows the size twice, and the stale one after switching | — | Not done | Two labels render on each row: `item.size \|\| item.sub` at `DailyNeedsCart.jsx:184`, printed at line 222, which is the string baked in when the line was added and never updated; and the live variant at line 236. Pick 1 kg and the first still reads 500 grm — exactly what you saw |
| 25 | Notifications for all apps | — | Done | `services/push.js` (Notifee + FCM, channel `order_updates`), `api/notifications.js`, the Notifications screen wired at `ProfileScreens/index.jsx:18`, and the backend's `utils/order_notifications.js` covering every order status. Two caveats: `notifications_t` is scoped by location with no per-customer read state, so nothing can be marked read; and the Settings notification toggles are local `useState` only (`Settings.jsx:73`) — they reset on every open and reach neither the server nor the push layer |
| 26 | Active in categories, inactive from the home banner | — | Done | Fixed by moving both screens onto one shop-status source — `buildShopStatusMap` in `utils/availability.js:121`, called from `GroceryItems.jsx:447` and `DailyNeedsCategories.jsx:302`. Categories previously checked only `shop_active_status` while the items screen also checked opening hours |

## Where the code disagrees with your markers

Four points are marked (done) but the code still has the behaviour you reported.

- **`#17` — Wishlist back goes to Home.** This is the clearest one. `GroceryItems.jsx:572` closes the category modal *before* opening the Wishlist, so there is nothing to return to; `handleProfileBack` then sends the user to the home tab. The fix is to keep the category screen mounted behind the Wishlist, or to record where the Wishlist was opened from and restore it on back.
- **`#19` — filters and kebabs are still there.** The item-level 3-dots were removed, but the shop-row `⋮` and five dead filter chips were not. They are pure decoration with no handler, which is worse than removing them: a tap does nothing and reads as a broken button.
- **`#4` — half of General is inert.** Country, Clear Cache and Version render but cannot be pressed, and two of them show invented values ("12.4 MB", "1.0.0").
- **`#5` is genuinely done**, so if the 3-dot is still visible on a device it is the old build — the APK installed at 16:49 today carries the commented-out version.

Two points you left unmarked are real defects rather than enhancements.

- **`#7` — the coupon logic is wrong, not merely unfinished.** One column, `coupon_upto_price`, is read as a minimum-order threshold in the selection screen and as the maximum discount in the cart. With the live rows in your database that produces nonsense: coupon `save10%` has `coupon_upto_price` 200 and `coupon_max_price_limit` 200, so it unlocks only at a subtotal of exactly ₹200. There is no minimum-order column in `coupon_code_t`, so either the dashboard needs one or the minimum check has to go.
- **`#24` — the duplicated size is a one-line fix.** Deleting the `sizeRow` block at `DailyNeedsCart.jsx:221-226` removes both the duplicate and the stale label, because the selector below it already shows the live variant.

## Fix order

Cheapest and most visible first. The first four are app-only changes; the last two need a decision from you.

| Order | Point | Change | Size |
| --- | --- | --- | --- |
| 1 | 24 | Delete the `sizeRow` block at `DailyNeedsCart.jsx:221-226` | 6 lines |
| 2 | 12 | `resizeMode="cover"` → `"contain"` at `CategoryShops.jsx:71` and `RestaurentsList.jsx:84,88`, or fix the upload ratio in the dashboard to 1.5:1 | 3 lines |
| 3 | 19 | Remove the shop-row `⋮` and the 5 dead chips, or give the chips real handlers | ~30 lines |
| 4 | 4 | Wire Country, Clear Cache and Version, or remove the three rows | ~20 lines |
| 5 | 20 | Clear `menuItemId` when search text changes, and show the "All" chip even when the shop has no `filter_names` | ~10 lines |
| 6 | 17 | Keep the category screen mounted behind the Wishlist, or remember the origin and restore it on back | moderate — touches the navigator |
| 7 | 21 | Add an optional email field to the post-OTP name step | small |
| 8 | 7 | Decide what gates a coupon, then stop reusing `coupon_upto_price` for two jobs and enforce `coupon_max_price_limit` in the cart | needs a dashboard column if a minimum order is wanted |
| 9 | 23 | Add a rating UI on delivered orders and call `/postorderrating`; drop the `\|\| 4` fallbacks so a real 0 is not displayed as 4 stars | new feature |
| 10 | 18 | Make home search query every shop at the location instead of one hardcoded shop name, reusing the shop-status map from `#26` so offline shops' items show as unavailable rather than missing | new feature; also removes the `'Grocery Super Store'` hardcode |

Two things outside this list still need doing before a release build: `src/api/config.js` points `BASE_URL` at `http://localhost:2409`, and the live backend still carries the wrong Firebase project, so production push will not reach the `zelvnest-585ee` app until that service account is deployed. The old key is still in git history and should be revoked.
