"use client";

import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { VStack } from "@astryxdesign/core/VStack";
import { CardElement, useElements, useStripe } from "@stripe/react-stripe-js";
import type { StripeCardElementChangeEvent } from "@stripe/stripe-js";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { prepareConfirmation } from "@/app/(site)/book/[appointmentId]/pay/actions";
import { CardField } from "@/components/stripe/CardField";
import { StripeElementsProvider } from "@/components/stripe/StripeElementsProvider";
import { cardLabel } from "@/lib/format";
import type { SavedCard } from "@/lib/stripe/payments";

const NEW_CARD = "new";

type Props = { appointmentId: number; amountLabel: string; email: string; savedCards: SavedCard[] };

function PayFormInner({ appointmentId, amountLabel, email, savedCards }: Props) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [choice, setChoice] = useState(savedCards[0]?.id ?? NEW_CARD);
  const [saveCard, setSaveCard] = useState(false);
  const [cardError, setCardError] = useState<string>();
  const [error, setError] = useState<string>();
  const [working, setWorking] = useState(false);

  async function pay() {
    if (!stripe || !elements || working) return;
    setWorking(true);
    setError(undefined);
    try {
      const usingSaved = choice !== NEW_CARD;
      // 1. Server re-checks the slot, applies "save card", returns the client secret.
      const prepared = await prepareConfirmation(appointmentId, {
        saveCard: !usingSaved && saveCard,
        savedPaymentMethodId: usingSaved ? choice : undefined,
      });
      if (!prepared.ok) {
        if (prepared.alreadyPaid) router.push(`/book/${appointmentId}/confirmation`);
        else setError(prepared.error);
        return;
      }
      // 2. Confirm in the browser with the Card Element (handles 3D Secure).
      const result = usingSaved
        ? await stripe.confirmCardPayment(prepared.clientSecret, { payment_method: choice })
        : await stripe.confirmCardPayment(prepared.clientSecret, {
            payment_method: { card: elements.getElement(CardElement)!, billing_details: { email } },
          });
      if (result.error) {
        setError(result.error.message ?? "Your payment didn't go through. Please try again.");
        return;
      }
      if (result.paymentIntent.status === "succeeded" || result.paymentIntent.status === "processing") {
        router.push(`/book/${appointmentId}/confirmation`);
        return;
      }
      setError("Your payment didn't go through. Please try again.");
    } finally {
      setWorking(false);
    }
  }

  const onCardChange = (event: StripeCardElementChangeEvent) => setCardError(event.error?.message);

  return (
    <VStack gap={5}>
      {savedCards.length > 0 ? (
        <RadioList label="Pay with" value={choice} onChange={setChoice}>
          {savedCards.map((card) => (
            <RadioListItem key={card.id} value={card.id} label={cardLabel(card)} />
          ))}
          <RadioListItem value={NEW_CARD} label="Use a new card" />
        </RadioList>
      ) : null}
      {choice === NEW_CARD ? (
        <VStack gap={3}>
          <CardField onChange={onCardChange} error={cardError} />
          <CheckboxInput label="Save this card for next time" value={saveCard} onChange={setSaveCard} />
        </VStack>
      ) : null}
      {error ? <Banner status="error" title="Payment not completed" description={error} /> : null}
      <Button
        variant="primary"
        label={`Pay ${amountLabel}`}
        onClick={pay}
        isLoading={working}
        isDisabled={!stripe}
        width="100%"
      />
    </VStack>
  );
}

/** Pay for an appointment with a new card (Card Element) or a saved card. */
export function PayForm(props: Props) {
  return (
    <StripeElementsProvider>
      <PayFormInner {...props} />
    </StripeElementsProvider>
  );
}
