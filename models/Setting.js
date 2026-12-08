import mongoose from "mongoose";
import {
  DEFAULT_PRODUCT_DISPLAY_LIMIT,
  PRODUCT_DISPLAY_LIMIT_VALUES,
  SETTING_KEYS,
} from "@/constants/merchandising";

/**
 * Singleton-style key/value settings document.
 * Currently stores storefront merchandising configuration such as the
 * customer product display limit. Keys are unique per configuration area.
 */
const SettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, "Setting key is required"],
      unique: true,
      trim: true,
      index: true,
    },
    productDisplayLimit: {
      type: mongoose.Schema.Types.Mixed,
      default: DEFAULT_PRODUCT_DISPLAY_LIMIT,
      validate: {
        validator: (value) => PRODUCT_DISPLAY_LIMIT_VALUES.includes(value),
        message: "Display limit must be 10, 20, 30, 50, or 'all'",
      },
    },
  },
  { timestamps: true },
);

export { SETTING_KEYS };

export default mongoose.models.Setting ||
  mongoose.model("Setting", SettingSchema);
