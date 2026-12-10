import {
  GET as listCategories,
  POST as createCategory,
} from "@/controllers/categories/categories.controller";

export const GET = listCategories;
export const POST = createCategory;
