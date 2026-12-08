import { useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';

// Handles the Android hardware back button / back gesture.
//
// `handler` returns true when it handled the back press (we navigated back),
// or false to let the next handler run (ultimately: the OS closes the app).
//
// BackHandler calls the most recently registered listener first, so a screen
// that mounts later (a deeper page) takes priority over App-level handling.
// The listener is registered once per `enabled` change and always calls the
// latest `handler` through a ref, so re-renders don't reshuffle that order.
//
// Note: screens shown inside a <Modal> get back presses via the Modal's
// `onRequestClose` instead; BackHandler does not fire while a Modal is open.
export default function useHardwareBack(handler, enabled = true) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () =>
      Boolean(handlerRef.current && handlerRef.current()),
    );
    return () => sub.remove();
  }, [enabled]);
}
