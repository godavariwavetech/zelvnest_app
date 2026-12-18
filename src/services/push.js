// Push notifications service (Firebase Cloud Messaging + Notifee).
//
// The backend sends order updates to the token registered here as data-only
// messages, and Notifee draws them: from onMessage while the app is open, and from the
// background handler otherwise. A message with a `notification` block (the dashboard
// still sends some) is drawn by Android itself unless the app is open.
//
// Push must never block the app: nothing here throws, and tokens are never logged.
import { Platform } from 'react-native';
import {
  deleteToken,
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import notifee, { AndroidImportance, AndroidStyle, EventType } from '@notifee/react-native';
import { BASE_URL, ENDPOINTS } from '../api/config';

// iOS has no Firebase app or push entitlement yet: see docs/ios-testflight.md.
const PUSH_ENABLED = Platform.OS === 'android';

// Android fixes a channel's sound when the channel is created, so a new sound needs a
// new id. firebase.json names the same id for messages that Android draws itself.
const CHANNEL_ID = 'order_updates_v2';
const OLD_CHANNEL_ID = 'order_updates';
const SOUND = 'order_chime'; // android/app/src/main/res/raw/order_chime.wav
const RETRY_DELAYS_MS = [5000, 20000];

// The customer this device is registered to; null while signed out.
let activeCustomerId = null;

// --- Taps --------------------------------------------------------------------
// A tap can arrive before the app is ready to navigate (cold start), so it waits
// here until startPushListeners supplies the handler.
let openOrderHandler = null;
let pendingOrderId = null;

function handleTap(data) {
  const orderId = data?.order_id;
  if (!orderId) return;
  if (openOrderHandler) openOrderHandler(String(orderId));
  else pendingOrderId = String(orderId);
}

// --- Display -----------------------------------------------------------------
let channelReady = null;

// Created once per install: later launches find the channel and leave it alone.
function ensureChannel() {
  if (!channelReady) {
    channelReady = (async () => {
      if (await notifee.getChannel(CHANNEL_ID)) return;
      await notifee.createChannel({
        id: CHANNEL_ID,
        name: 'Order updates',
        description: 'Status updates for your orders',
        importance: AndroidImportance.HIGH,
        sound: SOUND,
      });
      await notifee.deleteChannel(OLD_CHANNEL_ID);
    })().catch(e => {
      channelReady = null;
      throw e;
    });
  }
  return channelReady;
}

async function showNotification(message) {
  const data = message?.data || {};
  const title = data.title || message?.notification?.title;
  const body = data.body || message?.notification?.body;
  if (!title && !body) return;
  try {
    await ensureChannel();
    await notifee.displayNotification({
      // The same message delivered twice replaces itself instead of stacking.
      id: message.messageId,
      title,
      body: data.short || body, // collapsed: one line
      data,
      android: {
        channelId: CHANNEL_ID,
        importance: AndroidImportance.HIGH,
        sound: SOUND, // Android 7 and older, which have no channels
        style: { type: AndroidStyle.BIGTEXT, text: body || '' }, // expanded: everything
        pressAction: { id: 'default' },
      },
    });
    console.log('[PUSH] shown, order', data.order_id);
  } catch (e) {
    console.log('[PUSH] could not show notification:', e?.message);
  }
}

// --- Registration ------------------------------------------------------------
async function saveToken(customerId, token) {
  const res = await fetch(`${BASE_URL}${ENDPOINTS.postPlayerId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: customerId, player_id: token }),
  });
  const data = await res.json();
  if (data?.status !== 200) throw new Error(data?.message || `HTTP ${res.status}`);
  console.log('[PUSH] device registered for customer', customerId);
}

/** Called once from index.js, outside the component tree. */
export function registerBackgroundHandler() {
  if (!PUSH_ENABLED) return;
  try {
    setBackgroundMessageHandler(getMessaging(), async message => {
      // Android has already drawn a message that has a notification block.
      if (!message?.notification) await showNotification(message);
    });
    // Tap on a notification Notifee showed, after the app went to the background.
    notifee.onBackgroundEvent(async ({ type, detail }) => {
      if (type === EventType.PRESS) handleTap(detail.notification?.data);
    });
  } catch (e) {
    console.log('[PUSH] background handler not registered:', e?.message);
  }
}

/** Registers this device's push token against the signed-in customer. */
export async function registerDevice(customerId) {
  if (!PUSH_ENABLED) return;
  activeCustomerId = customerId;
  try {
    await ensureChannel();
    await notifee.requestPermission(); // Android 13+ prompt; no-op before that
  } catch (e) {
    console.log('[PUSH] notification setup failed:', e?.message);
  }
  for (let attempt = 0; ; attempt++) {
    // Signed out, or another customer signed in, while this was waiting.
    if (activeCustomerId !== customerId) return;
    try {
      const token = await getToken(getMessaging());
      if (activeCustomerId !== customerId) return;
      await saveToken(customerId, token);
      return;
    } catch (e) {
      console.log('[PUSH] registration failed:', e?.message);
      if (attempt >= RETRY_DELAYS_MS.length) return; // next launch tries again
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
    }
  }
}

/** On logout: this phone must stop receiving the customer's order updates. */
export async function unregisterDevice() {
  if (!PUSH_ENABLED) return;
  activeCustomerId = null;
  pendingOrderId = null;
  try {
    await deleteToken(getMessaging());
  } catch (e) {
    console.log('[PUSH] token not deleted:', e?.message);
  }
}

/**
 * Starts push listeners for the signed-in customer; returns a cleanup function.
 * onOpenOrder(orderId) is called with order_lst_t.id when a notification is tapped.
 */
export function startPushListeners(customerId, onOpenOrder) {
  if (!PUSH_ENABLED) return () => {};
  const stops = [];
  openOrderHandler = onOpenOrder || null;
  try {
    const messaging = getMessaging();
    stops.push(
      onMessage(messaging, showNotification),
      onTokenRefresh(messaging, token => {
        if (activeCustomerId !== customerId) return;
        saveToken(customerId, token).catch(e =>
          console.log('[PUSH] refreshed token not saved:', e?.message),
        );
      }),
      // Tap on a notification Android showed, app in the background.
      onNotificationOpenedApp(messaging, message => handleTap(message?.data)),
      // Tap on a notification Notifee showed, app open.
      notifee.onForegroundEvent(({ type, detail }) => {
        if (type === EventType.PRESS) handleTap(detail.notification?.data);
      }),
    );
    // Tap that started the app. Each of these reports it once.
    getInitialNotification(messaging)
      .then(message => message && handleTap(message.data))
      .catch(() => {});
    notifee
      .getInitialNotification()
      .then(initial => initial && handleTap(initial.notification?.data))
      .catch(() => {});
  } catch (e) {
    console.log('[PUSH] listeners not started:', e?.message);
  }
  if (pendingOrderId && openOrderHandler) {
    const orderId = pendingOrderId;
    pendingOrderId = null;
    openOrderHandler(orderId);
  }
  return () => {
    openOrderHandler = null;
    stops.forEach(stop => stop());
  };
}
