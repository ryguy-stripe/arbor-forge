import "server-only";
import Stripe from "stripe";

// UPGRADE: this is the API version every server-side Stripe request uses.
// stripe@16.12.0 is the last SDK release built for 2024-06-20; a newer SDK
// targets a newer API version, so bump both together.
export const STRIPE_API_VERSION = "2024-06-20" as const;

let client: Stripe | undefined;

/** The single server-side Stripe client. Created on first use. */
export function getStripe(): Stripe {
  if (!client) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
    // UPGRADE: apiVersion is set explicitly (it matches the SDK default) so
    // the pin is visible here instead of hidden inside the SDK.
    client = new Stripe(key, { apiVersion: STRIPE_API_VERSION });
  }
  return client;
}
