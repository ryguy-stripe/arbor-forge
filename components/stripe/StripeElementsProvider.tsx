"use client";

import { Elements } from "@stripe/react-stripe-js";
import type { ReactNode } from "react";
import { getStripeJs } from "@/lib/stripe/browser";

/**
 * Card Element integration: Elements is created without a clientSecret.
 * The secret is fetched just before confirmCardPayment / confirmCardSetup.
 * (Passing options.clientSecret here is the Payment Element pattern.)
 */
export function StripeElementsProvider({ children }: { children: ReactNode }) {
  return <Elements stripe={getStripeJs()}>{children}</Elements>;
}
