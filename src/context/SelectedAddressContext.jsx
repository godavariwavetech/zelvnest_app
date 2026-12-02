import React, { createContext, useContext, useMemo } from 'react';

// Shares the customer's currently-selected delivery address across the whole
// app (Home header, Address screen badge, cart). The value is OWNED by App.tsx
// (its `address` state, which is also persisted to the session and shown on
// Home) — this context only distributes it so deeply-nested screens like the
// cart can read it and update it without prop-drilling.
const SelectedAddressContext = createContext({
  selectedAddress: null,
  selectAddress: () => {},
});

export const SelectedAddressProvider = ({ selectedAddress, onSelect, children }) => {
  const value = useMemo(
    () => ({ selectedAddress: selectedAddress || null, selectAddress: onSelect || (() => {}) }),
    [selectedAddress, onSelect],
  );
  return (
    <SelectedAddressContext.Provider value={value}>
      {children}
    </SelectedAddressContext.Provider>
  );
};

export const useSelectedAddress = () => useContext(SelectedAddressContext);
