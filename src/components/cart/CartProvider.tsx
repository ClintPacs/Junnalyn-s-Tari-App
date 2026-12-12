"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  addCatalogItemToCart,
  addCustomTariItemToCart,
  clearCartItems,
  clearCartStorage,
  getCartFixedSubtotal,
  getCartItemCount,
  readCartFromStorage,
  removeCartItem,
  updateCartItemQuantity,
  writeCartToStorage,
  type AddCatalogCartInput,
  type AddCustomTariCartInput,
  type CartItem,
} from "@/lib/cart/storage";

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  fixedSubtotal: number;
  hasQuoteItems: boolean;
  isHydrated: boolean;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addCatalogItem: (input: AddCatalogCartInput) => void;
  addCustomTariItem: (input: AddCustomTariCartInput) => void;
  updateQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    setItems(readCartFromStorage());
    setIsHydrated(true);

    const handleStorage = () => {
      setItems(readCartFromStorage());
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const addCatalogItem = useCallback((input: AddCatalogCartInput) => {
    setItems((prev) => {
      const next = addCatalogItemToCart(prev, input);
      writeCartToStorage(next);
      return next;
    });
  }, []);

  const addCustomTariItem = useCallback((input: AddCustomTariCartInput) => {
    setItems((prev) => {
      const next = addCustomTariItemToCart(prev, input);
      writeCartToStorage(next);
      return next;
    });
  }, []);

  const updateQuantity = useCallback((id: string, quantity: number) => {
    setItems((prev) => {
      const next = updateCartItemQuantity(prev, id, quantity);
      writeCartToStorage(next);
      return next;
    });
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => {
      const next = removeCartItem(prev, id);
      writeCartToStorage(next);
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setItems(() => {
      const next = clearCartItems();
      clearCartStorage();
      writeCartToStorage(next);
      return next;
    });
  }, []);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const value = useMemo<CartContextValue>(() => {
    const itemCount = getCartItemCount(items);
    const { subtotal, hasQuoteItems } = getCartFixedSubtotal(items);
    return {
      items,
      itemCount,
      fixedSubtotal: subtotal,
      hasQuoteItems,
      isHydrated,
      isCartOpen,
      openCart,
      closeCart,
      addCatalogItem,
      addCustomTariItem,
      updateQuantity,
      removeItem,
      clearCart,
    };
  }, [
    items,
    isHydrated,
    isCartOpen,
    openCart,
    closeCart,
    addCatalogItem,
    addCustomTariItem,
    updateQuantity,
    removeItem,
    clearCart,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
