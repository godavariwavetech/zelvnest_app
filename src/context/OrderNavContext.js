import { createContext, useContext } from 'react';

// Lets any screen (e.g. the order-placed screen inside a nested cart modal)
// jump to the My Orders tab with a specific order's details open.
// openOrder(id): id is the numeric order_lst_t.id returned by /orderplaced.
const OrderNavContext = createContext({ openOrder: null });

export const OrderNavProvider = OrderNavContext.Provider;
export const useOrderNav = () => useContext(OrderNavContext);
