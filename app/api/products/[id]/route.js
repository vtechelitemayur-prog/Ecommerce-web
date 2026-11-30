import {
  DELETE as removeProduct,
  GET as getProduct,
  PUT as updateProduct,
} from "@/controllers/products/product.controller";

export const GET = getProduct;
export const PUT = updateProduct;
export const DELETE = removeProduct;
