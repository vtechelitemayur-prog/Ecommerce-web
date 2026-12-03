import mongoose from "mongoose";
import { PERMISSION_SET } from "../constants/permissions.js";

const RoleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    normalizedName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
    },
    systemKey: {
      type: String,
      default: undefined,
      unique: true,
      sparse: true,
      immutable: true,
    },
    isSystem: {
      type: Boolean,
      default: false,
      immutable: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    assignedUserCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    permissions: {
      type: [String],
      default: [],
      validate: {
        validator: (permissions) =>
          Array.isArray(permissions) &&
          new Set(permissions).size === permissions.length &&
          permissions.every((permission) => PERMISSION_SET.has(permission)),
        message: "Role contains an unknown or duplicate permission",
      },
    },
  },
  { timestamps: true },
);

export default mongoose.models.Role || mongoose.model("Role", RoleSchema);
