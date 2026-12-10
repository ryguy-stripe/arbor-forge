"use client";

import { Card } from "@astryxdesign/core/Card";
import { Field } from "@astryxdesign/core/Field";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { CardElement } from "@stripe/react-stripe-js";
import type { StripeCardElementChangeEvent, StripeCardElementOptions } from "@stripe/stripe-js";

export const CARD_ELEMENT_ID = "card-element";

// The Card Element renders inside a Stripe-hosted iframe, so Astryx tokens
// and CSS can't reach it. These values mirror the Arbor Forge theme
// (Forged Iron ink, Lichen Gray placeholder, Inter body font) and are the one
// place raw colours appear in app code.
export const cardElementStyle: StripeCardElementOptions["style"] = {
  base: {
    color: "#111613",
    fontFamily: "Inter, system-ui, sans-serif",
    fontSize: "16px",
    "::placeholder": { color: "#6C736E" },
  },
  invalid: { color: "#B3261E", iconColor: "#B3261E" },
};

type Props = { onChange: (event: StripeCardElementChangeEvent) => void; error?: string };

/** The classic Stripe Card Element, wrapped in an Astryx Field for its label and error. */
export function CardField({ onChange, error }: Props) {
  return (
    <Field label="Card" inputID={CARD_ELEMENT_ID} isRequired>
      <VStack gap={1}>
        <Card padding={3} variant="transparent">
          <CardElement id={CARD_ELEMENT_ID} options={{ hidePostalCode: false, style: cardElementStyle }} onChange={onChange} />
        </Card>
        {error ? (
          <Text type="supporting" color="inherit" role="alert">
            {error}
          </Text>
        ) : null}
      </VStack>
    </Field>
  );
}
