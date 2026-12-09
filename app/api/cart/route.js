import {
  getCart,
  replaceCart,
  clearCart,
} from "@/controllers/cart/cart.controller";

export const GET = getCart;
export const PUT = replaceCart;
export const DELETE = clearCart;
