import Stripe from "stripe";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

if (!stripeSecretKey && process.env.NODE_ENV === "production") {
  console.warn(
    "[Stripe Warning] STRIPE_SECRET_KEY environment variable is not defined in .env.local"
  );
}

// Reuse Stripe instance across module loads
export const stripe = new Stripe(stripeSecretKey || "dummy_key_for_build", {
  apiVersion: "2024-06-20",
  typescript: false,
});

export default stripe;
