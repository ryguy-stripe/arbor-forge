"use client";

import { Step, Stepper } from "@astryxdesign/core/Stepper";
import { VStack } from "@astryxdesign/core/VStack";
import { useActionState, useReducer, useRef, useState, useTransition, type CSSProperties } from "react";
import { createBooking, loadAvailability, type BookingState, type SlotOption } from "@/app/(site)/book/actions";
import { BookingSummary } from "@/components/booking/BookingSummary";
import { DateTimeStep } from "@/components/booking/DateTimeStep";
import { DetailsStep } from "@/components/booking/DetailsStep";
import { ServiceStep } from "@/components/booking/ServiceStep";
import { useSlideIn } from "@/components/booking/useSlideIn";
import type { AddressField, AddressParts } from "@/lib/address";
import { INITIAL_WIZARD, STEPS, wizardReducer } from "@/lib/booking-steps";
import { computePrice } from "@/lib/pricing";
import type { Service } from "@/lib/services";

const EMPTY_ADDRESS: AddressParts = { line1: "", line2: "", city: "", state: "", zip: "" };
// Clips the step while it slides in, so the page never scrolls sideways.
const stage: CSSProperties = { overflow: "clip" };

/** The /book flow: Service → Date & time → Details & pay, one step at a time. */
export function BookingWizard({ services, minDate }: { services: Service[]; minDate: string }) {
  const [wizard, dispatch] = useReducer(wizardReducer, INITIAL_WIZARD);
  const [slots, setSlots] = useState<SlotOption[]>([]);
  const [loadingSlots, startLoadingSlots] = useTransition();
  const [address, setAddress] = useState<AddressParts>(EMPTY_ADDRESS);
  const [notes, setNotes] = useState("");
  const stageRef = useRef<HTMLElement | null>(null);
  useSlideIn(stageRef, wizard.step, wizard.direction);

  const refreshSlots = (serviceId: number | null, date: string | null) => {
    if (serviceId === null || date === null) return setSlots([]);
    startLoadingSlots(async () => setSlots(await loadAvailability(serviceId, date)));
  };

  const [state, formAction, pending] = useActionState(async (prev: BookingState, form: FormData) => {
    form.set("serviceId", String(wizard.serviceId ?? ""));
    form.set("date", wizard.date ?? "");
    form.set("slot", wizard.slot ?? "");
    for (const [k, v] of Object.entries(address)) form.set(k, v);
    form.set("notes", notes);
    const result = await createBooking(prev, form);
    // A taken slot can only be fixed on Date & time: go back with fresh times.
    if (result.step === "datetime" && wizard.serviceId !== null && wizard.date !== null) {
      dispatch({ type: "slotTaken" });
      setSlots(await loadAvailability(wizard.serviceId, wizard.date));
    }
    return result;
  }, {});

  const service = services.find((s) => s.id === wizard.serviceId) ?? null;
  const price = service && wizard.date ? computePrice(service.priceCents, wizard.date) : null;
  const slotLabel = slots.find((s) => s.slot === wizard.slot)?.label ?? null;
  const canSubmit = service !== null && wizard.date !== null && wizard.slot !== null && address.line1.trim() !== "";
  const activeStep = STEPS.findIndex((s) => s.id === wizard.step);

  return (
    <form action={formAction}>
      <VStack gap={6}>
        <Stepper activeStep={activeStep} label="Booking steps" onStepClick={(i) => dispatch({ type: "goTo", step: STEPS[i].id })}>
          {STEPS.map((s, i) => (
            <Step key={s.id} step={i} label={s.label} />
          ))}
        </Stepper>
        {service ? <BookingSummary serviceName={service.name} date={wizard.date} slotLabel={slotLabel} price={price} /> : null}
        <VStack ref={stageRef} style={stage}>
          {wizard.step === "service" ? (
            <ServiceStep
              services={services}
              serviceId={wizard.serviceId}
              onChoose={(id) => {
                dispatch({ type: "chooseService", id });
                if (id !== wizard.serviceId) refreshSlots(id, wizard.date);
              }}
            />
          ) : wizard.step === "datetime" ? (
            <DateTimeStep
              minDate={minDate}
              date={wizard.date}
              slot={wizard.slot}
              slots={slots}
              loading={loadingSlots}
              error={state.step === "datetime" ? state.error : undefined}
              onDate={(date) => {
                dispatch({ type: "chooseDate", date });
                refreshSlots(wizard.serviceId, date);
              }}
              onSlot={(slot) => dispatch({ type: "chooseSlot", slot })}
              onBack={() => dispatch({ type: "back" })}
            />
          ) : (
            <DetailsStep
              values={address}
              onChange={(field: AddressField, value) => setAddress((a) => ({ ...a, [field]: value }))}
              notes={notes}
              onNotes={setNotes}
              fieldError={state.field && state.error ? { field: state.field, message: state.error } : undefined}
              error={state.step === "details" ? state.error : undefined}
              pending={pending}
              canSubmit={canSubmit}
              onBack={() => dispatch({ type: "back" })}
            />
          )}
        </VStack>
      </VStack>
    </form>
  );
}
