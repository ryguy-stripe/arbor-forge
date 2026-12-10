// The booking wizard: three steps shown one at a time. Choosing a service or
// a time moves forward; Back and the stepper move back. Pure, so it's tested
// without React.

export type StepId = "service" | "datetime" | "details";

export const STEPS: { id: StepId; label: string }[] = [
  { id: "service", label: "Service" },
  { id: "datetime", label: "Date & time" },
  { id: "details", label: "Details & pay" },
];

const ORDER: StepId[] = STEPS.map((s) => s.id);

export type WizardState = {
  step: StepId;
  /** 1 when the last move went forward, -1 when it went back (sets the slide's side). */
  direction: 1 | -1;
  serviceId: number | null;
  date: string | null;
  slot: string | null;
};

export type WizardAction =
  | { type: "chooseService"; id: number }
  | { type: "chooseDate"; date: string }
  | { type: "chooseSlot"; slot: string }
  | { type: "back" }
  | { type: "goTo"; step: StepId }
  | { type: "slotTaken" };

export const INITIAL_WIZARD: WizardState = { step: "service", direction: 1, serviceId: null, date: null, slot: null };

/** The furthest step the choices so far allow. */
function furthest(state: WizardState): number {
  if (state.slot !== null) return 2;
  if (state.serviceId !== null) return 1;
  return 0;
}

export function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case "chooseService":
      return {
        ...state,
        serviceId: action.id,
        slot: action.id === state.serviceId ? state.slot : null,
        step: "datetime",
        direction: 1,
      };
    case "chooseDate":
      return { ...state, date: action.date, slot: null };
    case "chooseSlot":
      return { ...state, slot: action.slot, step: "details", direction: 1 };
    case "back": {
      const i = ORDER.indexOf(state.step);
      return i === 0 ? state : { ...state, step: ORDER[i - 1], direction: -1 };
    }
    case "goTo": {
      const to = Math.min(ORDER.indexOf(action.step), furthest(state));
      const from = ORDER.indexOf(state.step);
      return to === from ? state : { ...state, step: ORDER[to], direction: to > from ? 1 : -1 };
    }
    case "slotTaken":
      return { ...state, slot: null, step: "datetime", direction: -1 };
  }
}

/** Web Animations keyframes: the new step slides in from the side it's travelling from. */
export function slideKeyframes(direction: 1 | -1, distancePx = 40): Keyframe[] {
  return [
    { opacity: 0, transform: `translateX(${direction * distancePx}px)` },
    { opacity: 1, transform: "none" },
  ];
}
