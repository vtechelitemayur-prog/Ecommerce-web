import mongoose from "mongoose";

const RefreshSessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    replacedByTokenHash: {
      type: String,
      default: null,
    },
    replacementTokenRecovery: {
      type: String,
      default: null,
      select: false,
    },
    replacementTokenRecoveryExpiresAt: {
      type: Date,
      default: null,
      index: true,
      select: false,
    },
    ipAddress: {
      type: String,
      default: null,
    },
    userAgent: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Method to verify if session is active and not expired/revoked
RefreshSessionSchema.methods.isValid = function () {
  if (this.revokedAt) return false;
  if (this.replacedByTokenHash) return false;
  return new Date(this.expiresAt) > new Date();
};

export default mongoose.models.RefreshSession ||
  mongoose.model("RefreshSession", RefreshSessionSchema);
