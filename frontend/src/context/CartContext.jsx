import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const CART_STORAGE_KEY = 'foodsy_cart';
const FREE_DELIVERY_THRESHOLD = 499;
const STANDARD_DELIVERY_FEE = 40;
const GST_RATE = 0.05;

const EMPTY_CART = {
  restaurant: null,
  items: [],
};

function roundCurrency(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function loadInitialCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return EMPTY_CART;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items) || parsed.items.length === 0) {
      return EMPTY_CART;
    }
    return {
      restaurant: parsed.restaurant || null,
      items: parsed.items,
    };
  } catch {
    return EMPTY_CART;
  }
}

function pickRestaurantSummary(restaurant) {
  if (!restaurant) return null;
  return {
    _id: restaurant._id,
    name: restaurant.name,
    address: restaurant.address || '',
    image: restaurant.image || '',
    prepTimeMins: restaurant.prepTimeMins || 30,
  };
}

function pickItemSnapshot(item) {
  return {
    _id: item._id,
    name: item.name,
    price: Number(item.price),
    isVeg: Boolean(item.isVeg),
    image: item.image || '',
    category: item.category || '',
  };
}

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [cart, setCart] = useState(loadInitialCart);

  useEffect(() => {
    try {
      if (cart.items.length === 0) {
        localStorage.removeItem(CART_STORAGE_KEY);
      } else {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const addItem = useCallback(
    (item, restaurant) => {
      if (!item?._id || !restaurant?._id) {
        return { conflict: false };
      }

      if (cart.items.length > 0 && cart.restaurant?._id && cart.restaurant._id !== restaurant._id) {
        return {
          conflict: true,
          currentRestaurant: cart.restaurant,
        };
      }

      setCart((prev) => {
        const existingIndex = prev.items.findIndex((i) => i._id === item._id);
        const nextItems =
          existingIndex >= 0
            ? prev.items.map((i, idx) =>
                idx === existingIndex ? { ...i, quantity: i.quantity + 1 } : i
              )
            : [...prev.items, { ...pickItemSnapshot(item), quantity: 1 }];

        return {
          restaurant: prev.restaurant || pickRestaurantSummary(restaurant),
          items: nextItems,
        };
      });

      return { conflict: false };
    },
    [cart.items.length, cart.restaurant]
  );

  const replaceCartWithItem = useCallback((item, restaurant) => {
    if (!item?._id || !restaurant?._id) return;
    setCart({
      restaurant: pickRestaurantSummary(restaurant),
      items: [{ ...pickItemSnapshot(item), quantity: 1 }],
    });
  }, []);

  const updateQuantity = useCallback((itemId, nextQuantity) => {
    setCart((prev) => {
      if (nextQuantity <= 0) {
        const filtered = prev.items.filter((i) => i._id !== itemId);
        return filtered.length === 0 ? EMPTY_CART : { ...prev, items: filtered };
      }
      return {
        ...prev,
        items: prev.items.map((i) =>
          i._id === itemId ? { ...i, quantity: nextQuantity } : i
        ),
      };
    });
  }, []);

  const removeItem = useCallback((itemId) => {
    setCart((prev) => {
      const filtered = prev.items.filter((i) => i._id !== itemId);
      return filtered.length === 0 ? EMPTY_CART : { ...prev, items: filtered };
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart(EMPTY_CART);
  }, []);

  const getItemQuantity = useCallback(
    (itemId) => {
      const found = cart.items.find((i) => i._id === itemId);
      return found ? found.quantity : 0;
    },
    [cart.items]
  );

  const totals = useMemo(() => {
    const itemCount = cart.items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = roundCurrency(
      cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0)
    );
    const deliveryFee =
      subtotal === 0 ? 0 : subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
    const tax = roundCurrency(subtotal * GST_RATE);
    const total = roundCurrency(subtotal + deliveryFee + tax);

    return { itemCount, subtotal, deliveryFee, tax, total };
  }, [cart.items]);

  const value = {
    restaurant: cart.restaurant,
    items: cart.items,
    ...totals,
    addItem,
    replaceCartWithItem,
    updateQuantity,
    removeItem,
    clearCart,
    getItemQuantity,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
