import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWishlist, WishlistHeart } from '../../context/WishlistContext';
import { useGroceryCart } from '../../context/CartContext';
import { useOrderNav } from '../../context/OrderNavContext';
import { loadWishlistProduct } from '../../utils/wishlistProduct';
import { createGuardedAdd } from '../../utils/guardedCartAdd';
import { buildShopStatusMap } from '../../utils/availability';
import ProductDetails from '../DailyNeedsScreens/ProductDetails';
import { toProductCard } from '../DailyNeedsScreens/GroceryItems';
import { toShopRow } from '../DailyNeedsScreens/CategoryShops';
import WaterTins from '../DailyNeedsScreens/WaterTins';
import DailyNeedsCart from '../DailyNeedsScreens/DailyNeedsCart';
import FoodShopItems from '../FoodScreens/FoodShopItems';

const itemPlaceholder = require('../../assets/categoryImages/groceries.png');
const backIcon = require('../../assets/icons/back.png');

const GREEN = '#2E8B4A';

const WishlistCard = ({ entry, onPress, loading }) => {
  const image =
    entry.image && (typeof entry.image === 'number' || entry.image.uri)
      ? entry.image
      : itemPlaceholder;
  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.85} onPress={onPress}>
      <View style={styles.cardImage}>
        <Image source={image} style={styles.cardImageInner} resizeMode="cover" />
        {/* Tapping the (filled) heart removes it from the wishlist. */}
        <WishlistHeart
          entry={entry}
          buttonStyle={styles.wishlistBtn}
          iconStyle={styles.wishlistIcon}
        />
        {entry.rating != null && (
          <View style={styles.ratingBadge}>
            <Text style={styles.ratingStar}>★</Text>
            <Text style={styles.ratingText}>{Number(entry.rating).toFixed(1)}</Text>
          </View>
        )}
        {loading && (
          <View style={styles.cardLoading}>
            <ActivityIndicator color="#0E7C9D" />
          </View>
        )}
      </View>

      <Text style={styles.cardName} numberOfLines={1}>
        {entry.name}
      </Text>

      <View style={styles.priceLine}>
        <Text style={styles.price}>₹{entry.price}</Text>
        {entry.mrp > entry.price && <Text style={styles.mrp}>₹{entry.mrp}</Text>}
        {entry.off > 0 && <Text style={styles.off}>{entry.off}% off</Text>}
        {!!entry.size && (
          <View style={styles.sizePill}>
            <Text style={styles.sizeText}>{entry.size}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

const Wishlist = ({ onBack, customer, location }) => {
  const insets = useSafeAreaInsets();
  const { items } = useWishlist();
  const { cart, entries, count, total, add, decrement, remove, clear } = useGroceryCart();
  const { openOrder } = useOrderNav();
  const guardedAdd = createGuardedAdd({ cart, onAdd: add, onClear: clear });

  const [loadingKey, setLoadingKey] = useState(null);
  // The opened entry: { entry, kind, item, shop, siblings } from loadWishlistProduct,
  // plus `product` (ProductDetails shape) for daily-needs products.
  const [opened, setOpened] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // A saved entry only holds what the card shows, so the live product (sizes,
  // prices, availability) is loaded first and then opened in the same screen the
  // normal listings use.
  const openEntry = async entry => {
    if (loadingKey) return;
    setLoadingKey(entry.key);
    try {
      const found = await loadWishlistProduct(entry);
      if (!mounted.current) return;
      if (!found) {
        Alert.alert('Product not available', `${entry.name || 'This product'} could not be found right now.`);
        return;
      }
      setOpened({
        ...found,
        entry,
        product: found.kind === 'product' ? toProductCard(found.item) : null,
        // Built once: WaterTins reloads whenever its store object changes.
        store: found.kind === 'water' ? toShopRow(found.shop) : null,
      });
    } catch (e) {
      console.log('[Wishlist] open product error:', e.message);
      if (mounted.current) {
        Alert.alert('Could not open product', 'Please check your connection and try again.');
      }
    } finally {
      if (mounted.current) setLoadingKey(null);
    }
  };
  const closeOpened = () => setOpened(null);

  // Instant water delivery: same outcome as CategoryShops — close the tins, open the cart.
  const addWater = waterItem =>
    guardedAdd(waterItem, undefined, added => {
      if (!added) {
        Alert.alert(
          'Could not add to cart',
          'This water tin could not be added to your cart. It may no longer be available — please refresh and try again.',
        );
        return;
      }
      closeOpened();
      setCartOpen(true);
    });

  // Keeps the heart on the details screen tied to the entry it was opened from.
  const wishlistSource = opened && {
    table_name: opened.entry.table_name,
    shop_id: opened.entry.shop_id,
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={['#bdeefa', '#26afd1']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.topGradient, { paddingTop: insets.top + 8 }]}
      >
        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.7} onPress={onBack}>
            <Image source={backIcon} style={styles.backArrow} resizeMode="contain" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Wishlist
          </Text>
        </View>
      </LinearGradient>
      {items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Your wishlist is empty.</Text>
          <Text style={styles.emptySub}>
            Tap the ♥ on any item to save it here.
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.gridWrap}>
            {items.map(entry => (
              <WishlistCard
                key={entry.key}
                entry={entry}
                loading={loadingKey === entry.key}
                onPress={() => openEntry(entry)}
              />
            ))}
          </View>
        </ScrollView>
      )}

      {opened?.kind === 'product' && (
        <ProductDetails
          visible
          product={opened.product}
          related={opened.siblings.map(toProductCard).filter(p => p.id !== opened.product.id)}
          wishlistSource={wishlistSource}
          // The saved entry itself, so the heart shows filled for the product it was
          // opened from (not for a related product opened from inside the screen).
          wishlistEntry={opened.product.name === opened.entry.name ? opened.entry : null}
          onClose={closeOpened}
          onOpen={product => setOpened(prev => ({ ...prev, product }))}
          cart={cart}
          onAdd={guardedAdd}
          onDec={decrement}
          onAddVariant={guardedAdd}
          onRemove={remove}
          shopStatusMap={buildShopStatusMap(opened.shop ? [opened.shop] : [])}
          cartEntries={entries}
          cartCount={count}
          cartTotal={total}
          onCartPress={() => setCartOpen(true)}
        />
      )}

      {opened?.kind === 'water' && (
        <WaterTins
          visible
          store={opened.store}
          initialTinName={opened.item.item_name}
          onClose={closeOpened}
          onAddToCart={addWater}
          customer={customer}
        />
      )}

      {opened?.kind === 'food' && (
        <FoodShopItems
          shop={opened.shop}
          initialItem={opened.item}
          initialWishlistSource={wishlistSource}
          onClose={closeOpened}
          customer={customer}
          location={location}
          onNavigateToOrders={() => openOrder && openOrder(null)}
        />
      )}

      <DailyNeedsCart
        visible={cartOpen}
        onClose={() => setCartOpen(false)}
        entries={entries}
        onInc={guardedAdd}
        onDec={decrement}
        onRemove={remove}
        onClear={clear}
        customer={customer}
        location={location}
        categoryId={2}
        onNavigateToOrders={() => openOrder && openOrder(null)}
        onNavigateToGrocery={() => setCartOpen(false)}
      />
    </View>
  );
};

export default Wishlist;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4FBFD' },
  topGradient: {
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    paddingBottom: hp('3%'),
    paddingTop: hp('2%'),
  },
  backArrow: {
    height: wp('5%'),
    width: wp('8%'),
    tintColor: '#0E7C9D',
  },
  headerTitle: {
    flex: 1,
    fontSize: wp('5%'),
    fontWeight: '700',
    color: '#0E7C9D',
    marginLeft: 14,
  },

  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: wp('10%') },
  emptyText: { fontSize: wp('4.2%'), fontWeight: '700', color: '#5A6469' },
  emptySub: { fontSize: wp('3.5%'), color: '#8A9AA0', marginTop: hp('1%'), textAlign: 'center' },

  gridContent: {
    paddingHorizontal: wp('2.5%'),
    paddingTop: hp('1.5%'),
    paddingBottom: hp('4%'),
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    padding: 7,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardImage: {
    width: '100%',
    height: wp('30%'),
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#F2F6F7',
  },
  cardImageInner: { width: '100%', height: '100%' },
  cardLoading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  wishlistBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: wp('7%'),
    height: wp('7%'),
    borderRadius: wp('7%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  wishlistIcon: { width: wp('3.6%'), height: wp('3.6%') },
  ratingBadge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  ratingStar: { fontSize: 11, color: GREEN, marginRight: 2 },
  ratingText: { fontSize: 11, fontWeight: '700', color: GREEN },
  cardName: { fontSize: 13, fontWeight: '700', color: '#1A1A1A', marginTop: 7 },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    flexWrap: 'wrap',
  },
  price: { fontSize: 14, fontWeight: '700', color: '#1A1A1A' },
  mrp: {
    fontSize: 11,
    color: '#9E9E9E',
    textDecorationLine: 'line-through',
    marginLeft: 4,
  },
  off: { fontSize: 11, fontWeight: '700', color: GREEN, marginLeft: 4 },
  sizePill: {
    borderWidth: 1,
    borderColor: '#D9DDE2',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 6,
  },
  sizeText: { fontSize: 11, fontWeight: '600', color: '#555555' },
});
