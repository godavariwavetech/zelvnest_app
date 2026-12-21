/**
 * ZelvNest App
 *
 * @format
 */

import { useEffect, useRef, useState } from 'react';
import { StatusBar, StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { loadSession, saveSession, clearSession } from './src/utils/session';
import OnboardingScreen from './src/Screens/OnboardingScreen';
import SplashScreen from './src/Screens/SplashScreen';
import SplashScreen2 from './src/Screens/SplashScreen2';
import LoginScreen from './src/Screens/LoginScreen';
import LocationScreen from './src/Screens/LocationScreen';
import LocationDetails from './src/Screens/LocationDetails';
import OtpScreen from './src/Screens/OtpScreen';
import HomeScreen from './src/Screens/HomeScreen';
import OrdersScreen from './src/Screens/OrdersScreen';
import ProfileScreen from './src/Screens/Profile';
import PROFILE_SCREENS from './src/Screens/ProfileScreens';
import { CartConflictHost } from './src/components/CartConflictModal';
import BottomTabBar, { TabKey } from './src/components/BottomTabBar';
import { WishlistProvider } from './src/context/WishlistContext';
import { CartProvider } from './src/context/CartContext';
import { SelectedAddressProvider } from './src/context/SelectedAddressContext';
import useHardwareBack from './src/hooks/useHardwareBack';
import { registerDevice, startPushListeners, unregisterDevice } from './src/services/push';
import { LanguageProvider } from './src/context/LanguageContext';
import { OrderNavProvider } from './src/context/OrderNavContext';
import { getMessaging } from '@react-native-firebase/messaging';

function App() {
  const isDarkMode = useColorScheme() === 'dark';
  const [onboarded, setOnboarded] = useState(false);
  // Splash screens shown for both new and logged-in users
  const [splashDone, setSplashDone] = useState(false);
  const [splashScreen2Done, setSplashScreen2Done] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [locationSet, setLocationSet] = useState(false);
  const [location, setLocation] = useState<any>(null);
  const [address, setAddress] = useState<any>(null);
  const [manualEntry, setManualEntry] = useState(false);
  const [phone, setPhone] = useState('');
  const [loginOtp, setLoginOtp] = useState('');
  const [showOtp, setShowOtp] = useState(false);
  const [tab, setTab] = useState<TabKey>('home');
  const [customer, setCustomer] = useState<any>(null);
  const [profileScreen, setProfileScreen] = useState<string | null>(null);
  const [profileFromHome, setProfileFromHome] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [hasCompletedLocationOnboarding, setHasCompletedLocationOnboarding] = useState(false);

  useEffect(() => {
    (async () => {
      const s = await loadSession();
      if (s) {
        if (s.loggedIn && s.customer) {
          setCustomer(s.customer);
          setLoggedIn(true);
        }
        if (s.location) setLocation(s.location);
        if (s.address) setAddress(s.address);
        if (s.locationSet) setLocationSet(true);
        if (s.hasCompletedLocationOnboarding) setHasCompletedLocationOnboarding(true);
      }
      setHydrated(true);
    })();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveSession({ loggedIn, customer, location, address, locationSet, hasCompletedLocationOnboarding });
  }, [hydrated, loggedIn, customer, location, address, locationSet, hasCompletedLocationOnboarding]);

  // Re-validate the restored delivery address against the backend, once per
  // launch. The address is persisted so Home can render immediately on a cold
  // start, but it must never outlive the server row: an address edited on
  // another device is adopted, and a deleted one is dropped instead of being
  // restored from AsyncStorage.
  //
  // A failed request deliberately changes nothing — being offline must not
  // blank out the customer's address. Nothing is auto-selected either: if no
  // address was persisted, Home stays empty until the customer picks one.
  const addressRevalidated = useRef(false);

  const gerFcmToken = async () => {
    try {
      const token = await getMessaging().getToken();  
    console.log('FCM Token:', token);
    } catch (error) {
      console.error('Error getting FCM token:', error);
    } 

  };

  useEffect(() => {
    gerFcmToken();
    if (!hydrated || !loggedIn || addressRevalidated.current) return;
    const customerId = customer?.customer_id ?? customer?.id;
    if (!customerId || address?.id == null) return;
    addressRevalidated.current = true;
    let cancelled = false;
    (async () => {
      try {
        const { getAddresses } = await import('./src/api/address');
        const rows = await getAddresses(customerId);
        if (cancelled || !Array.isArray(rows)) return;
        const server = rows.find((a: any) => Number(a.id) === Number(address.id));
        if (!server) {
          console.log('[APP] stored delivery address no longer exists — clearing');
          setAddress(null);
        } else if (
          String(server.full_address ?? '') !== String(address.full_address ?? '')
        ) {
          console.log('[APP] stored delivery address was edited — adopting server copy');
          setAddress(server);
        }
      } catch (e: any) {
        // Keep the persisted address: a network error is not proof of deletion.
        console.log('[APP] address re-validation skipped:', e?.message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated, loggedIn, customer, address]);

  // Push: register this device against the signed-in customer and listen for
  // messages. Keyed on the customer id so a different account re-registers, and
  // torn down on logout. Failures are swallowed inside the service — push must
  // never block the app.
  const pushCustomerId = customer?.customer_id ?? customer?.id ?? null;
  useEffect(() => {
    if (!loggedIn || !pushCustomerId) return undefined;
    registerDevice(pushCustomerId);
    // Tapping a notification opens that order (openOrder only uses state setters).
    const stop = startPushListeners(pushCustomerId, (orderId: string) => openOrder(orderId));
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedIn, pushCustomerId]);

  const ActiveProfileScreen = profileScreen ? PROFILE_SCREENS[profileScreen] : null;

  // Opening a profile option swaps ProfileScreen out of the tree (the ternary
  // below), so its ScrollView is destroyed and remounts at the top on the way
  // back. Park the last offset here and hand it back on remount. A ref, not
  // state: the value is only read while mounting, and re-rendering App on every
  // scroll frame would be wasteful.
  const profileScrollOffset = useRef(0);

  const changeTab = (key: TabKey) => {
    setProfileScreen(null);
    setProfileFromHome(false);
    setTab(key);
  };

  // Order to open in My Orders once its list loads (set by "Track order").
  const [focusOrderId, setFocusOrderId] = useState<number | string | null>(null);
  const openOrder = (orderId: number | string | null) => {
    setFocusOrderId(orderId ?? null);
    changeTab('orders');
  };

  const openProfileScreen = (key: string) => {
    setProfileFromHome(true);
    setTab('profile');
    setProfileScreen(key);
  };

  const handleProfileBack = () => {
    // If we're viewing a profile sub-screen (account, wishlist, etc), go back to profile menu
    // If it was opened directly from Home (e.g. tapping the address), return to Home.
    if (profileScreen && profileFromHome) {
      setProfileScreen(null);
      setProfileFromHome(false);
      setTab('home');
    } else if (profileScreen) {
      setProfileScreen(null);
    } else {
      // If we're on the profile menu, go back to home tab
      setProfileFromHome(false);
      setTab('home');
    }
  };

  const logout = () => {
    clearSession();
    unregisterDevice();
    // The next customer starts at the top of their own profile menu.
    profileScrollOffset.current = 0;
    setProfileScreen(null);
    setTab('home');
    setCustomer(null);
    setShowOtp(false);
    setLocationSet(false);
    setLocation(null);
    setAddress(null);
    // Save only the hasCompletedLocationOnboarding flag so new users don't see location gate
    saveSession({ 
      hasCompletedLocationOnboarding: true 
    });
    setManualEntry(false);
    setLoggedIn(false);
    setOnboarded(false);
    setSplashDone(false);
    setSplashScreen2Done(false);
    // NOTE: hasCompletedLocationOnboarding is NOT reset on logout
    // This ensures users who already completed location onboarding won't see it again
  };

  // Android back button / gesture: go to the previous page instead of closing
  // the app. Returning false lets Android handle it (exits from Home / Login).
  useHardwareBack(() => {
    if (loggedIn && locationSet) {
      if (tab === 'profile') {
        handleProfileBack();
        return true;
      }
      if (tab !== 'home') {
        changeTab('home');
        return true;
      }
      return false;
    }
    if (loggedIn && manualEntry) {
      setManualEntry(false);
      return true;
    }
    if (!loggedIn && showOtp) {
      setShowOtp(false);
      return true;
    }
    return false;
  });

  if (!hydrated) {
    return <SafeAreaProvider />;
  }

  // New user flow: Onboarding → Splash1 → Splash2 → Login → Location → Home
  if (!loggedIn && !onboarded) {
    return (
      <SafeAreaProvider>
        <OnboardingScreen onDone={() => setOnboarded(true)} />
      </SafeAreaProvider>
    );
  }

  // After onboarding, show splash screens to new users before login
  if (!loggedIn && onboarded && !splashDone) {
    return (
      <SafeAreaProvider>
        <SplashScreen onDone={() => setSplashDone(true)} />
      </SafeAreaProvider>
    );
  }

  if (!loggedIn && onboarded && splashDone && !splashScreen2Done) {
    return (
      <SafeAreaProvider>
        <SplashScreen2 onDone={() => setSplashScreen2Done(true)} />
      </SafeAreaProvider>
    );
  }

  // Existing user flow: Splash1 → Splash2 → Location → Home (if logged in)
  if (loggedIn && !splashDone) {
    return (
      <SafeAreaProvider>
        <SplashScreen onDone={() => setSplashDone(true)} />
      </SafeAreaProvider>
    );
  }

  if (loggedIn && splashDone && !splashScreen2Done) {
    return (
      <SafeAreaProvider>
        <SplashScreen2 onDone={() => setSplashScreen2Done(true)} />
      </SafeAreaProvider>
    );
  }

  // If logged-in and location is set, show the main app
  if (loggedIn && locationSet) {
    return (
      <SafeAreaProvider>
        <CartProvider customer={customer}>
          <WishlistProvider customer={customer} location={location}>
           <SelectedAddressProvider selectedAddress={address} onSelect={setAddress}>
           <OrderNavProvider value={{ openOrder }}>
            <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
            <CartConflictHost />
            <View style={styles.container}>
              {tab === 'home' && (
                <HomeScreen
                  location={location}
                  customer={customer}
                  address={address}
                  onOpenProfileScreen={openProfileScreen}
                  onNavigateToOrders={() => changeTab('orders')}
                />
              )}
              {tab === 'orders' && (
                <OrdersScreen
                  customer={customer}
                  onBack={() => changeTab('home')}
                  focusOrderId={focusOrderId}
                  onFocusHandled={() => setFocusOrderId(null)}
                />
              )}
              {tab === 'profile' &&
                (ActiveProfileScreen ? (
                  <ActiveProfileScreen
                    onBack={handleProfileBack}
                    customer={customer}
                    location={location}
                    address={address}
                    onSelectAddress={setAddress}
                    onLogout={logout}
                    onCustomerUpdate={(updated: any) =>
                      setCustomer((prev: any) => ({ ...prev, ...updated }))
                    }
                  />
                ) : (
                  <ProfileScreen
                    onSelect={(key: string) => {
                      setProfileFromHome(false);
                      setProfileScreen(key);
                    }}
                    onBack={handleProfileBack}
                    customer={customer}
                    name={customer?.customer_name}
                    phone={customer?.customer_mobile_number}
                    initialScrollOffset={profileScrollOffset.current}
                    onScrollOffsetChange={(y: number) => {
                      profileScrollOffset.current = y;
                    }}
                    onCustomerUpdate={(updated: any) =>
                      setCustomer((prev: any) => ({ ...prev, ...updated }))
                    }
                  />
                ))}
              {!ActiveProfileScreen && <BottomTabBar active={tab} onChange={changeTab} />}
            </View>
           </OrderNavProvider>
           </SelectedAddressProvider>
          </WishlistProvider>
        </CartProvider>
      </SafeAreaProvider>
    );
  }

  // If logged-in but location not set, show location gate
  if (loggedIn) {
    // Check if user needs to complete location onboarding
    const needsLocationOnboarding = !hasCompletedLocationOnboarding;
    
    // Show LocationDetails if manual entry is requested
    if ((needsLocationOnboarding || !locationSet) && manualEntry) {
      return (
        <SafeAreaProvider>
          <LocationDetails
            customer={customer}
            // Pass through whatever the location step already resolved so the
            // address screen centres its map on it instead of looking it up
            // again. Null on the "enter manually" path, where the customer
            // never gave us a position — LocationDetails resolves one itself.
            location={location}
            onBack={() => setManualEntry(false)}
            onSaved={({ location: loc, address: addr }: any) => {
              setLocation(loc ?? null);
              setAddress(addr ?? null);
              setManualEntry(false);
              setLocationSet(true);
              setHasCompletedLocationOnboarding(true);
            }}
          />
        </SafeAreaProvider>
      );
    }

    // Show LocationScreen only to NEW users who haven't completed onboarding yet
    if (needsLocationOnboarding) {
      return (
        <SafeAreaProvider>
          <LocationScreen
            customer={customer}
            onContinue={(payload: any) => {
              if (payload?.manual) {
                setManualEntry(true);
                return;
              }
              setLocation(payload?.location ?? null);
              // Device-location flow saves an address and returns it; show it on Home.
              if (payload?.address) setAddress(payload.address);
              setLocationSet(true);
              setHasCompletedLocationOnboarding(true);
            }}
          />
        </SafeAreaProvider>
      );
    }

    // If location is not set yet (shouldn't happen for existing users with fetched addresses)
    // but if it does, just mark it as set and proceed to home
    if (!locationSet) {
      setLocationSet(true);
    }
  }

  // Not logged in: show login screen
  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      {showOtp ? (
        <OtpScreen
          phone={phone}
          loginotp={loginOtp}
          onContinue={async (data: any) => {
            setCustomer(data);
            setLoggedIn(true);
            // For new users, mark splash screens as done so they don't show again after OTP
            // They've already seen them before login screen
            setSplashDone(true);
            setSplashScreen2Done(true);
            
            // Fetch the customer's saved addresses
            try {
              const { getAddresses } = await import('./src/api/address');
              const addresses = await getAddresses(data.customer_id);
              if (addresses && addresses.length > 0) {
                // Load the first address (or the 'Home' address if multiple exist)
                const homeAddr = addresses.find((addr: any) => addr.address_type === 'Home') || addresses[0];
                setAddress(homeAddr);
                setLocationSet(true);

                // logout() clears `location`, and skipping the location gate (which
                // is what setLocationSet(true) does) means nothing else ever sets it
                // again — so the app would run with location === null and every
                // screen would silently fall back to DEFAULT_LOCATION_ID. Re-resolve
                // the serviceable location from the saved address's coordinates, the
                // same /getuserlocation call the location screen makes with GPS.
                try {
                  const { getUserLocation } = await import('./src/api/location');
                  const resolved = await getUserLocation(
                    Number(homeAddr.customer_latitude),
                    Number(homeAddr.customer_longitude),
                  );
                  if (resolved) {
                    setLocation(resolved);
                  } else {
                    // Address sits outside every serviceable area. Keep the id the
                    // address was saved against so shops/banners still scope to it.
                    console.log('[APP] no serviceable location for the saved address');
                    if (homeAddr.location_id) {
                      setLocation({ id: homeAddr.location_id } as any);
                    }
                  }
                } catch (e: any) {
                  console.log('[APP] could not resolve location from address:', e?.message);
                  if (homeAddr.location_id) setLocation({ id: homeAddr.location_id } as any);
                }
              } else {
                // New customer with no saved address: force the location/address
                // onboarding gate to show. The device-wide hasCompletedLocationOnboarding
                // flag may be stale (set true by a previous user/logout), so reset it
                // here based on this customer's actual data.
                setAddress(null);
                setLocationSet(false);
                setHasCompletedLocationOnboarding(false);
              }
            } catch (e) {
              console.log('[APP] Failed to load customer addresses:', e.message);
              // Continue anyway, user will be prompted to set location if needed
            }
          }}
        />
      ) : (
        <LoginScreen
          onContinue={({ phone: enteredPhone, loginotp }: { phone: string; loginotp: string }) => {
            setPhone(enteredPhone);
            setLoginOtp(loginotp);
            setShowOtp(true);
          }}
        />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

// LanguageProvider wraps every App screen (App has many early returns).
function Root() {
  return (
    <LanguageProvider>
      <App />
    </LanguageProvider>
  );
}

export default Root;
