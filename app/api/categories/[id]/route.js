import {
  DELETE as removeCategory,
  PUT as updateCategory,
} from "@/controllers/categories/categories.controller";

export const PUT = updateCategory;
export const DELETE = removeCategory;
