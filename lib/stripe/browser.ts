import { loadStripe, type Stripe } from "@stripe/stripe-js";

let stripePromise: Promise<Stripe | null> | undefined;

/** Stripe.js for the browser. Loaded once and shared by every Elements form. */
export function getStripeJs(): Promise<Stripe | null> {
  if (!stripePromise) {
    // UPGRADE: Stripe.js is pinned to the same API version as the server.
    stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!, {
      apiVersion: "2024-06-20",
    });
  }
  return stripePromise;
}
