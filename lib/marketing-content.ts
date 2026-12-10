// FICTIONAL WORKSHOP CONTENT. Arbor Forge, its history, stats, credentials, organisations and reviews are invented for the Stripe upgrade workshop.
// None of the organisations below exist, and no real association, logo or
// licence is claimed. Change the landing page's facts here, nowhere else.

export const FOUNDED_YEAR = 1976;

/** Whole years since the (fictional) founding year. */
export function yearsInBusiness(now: Date): number {
  return now.getFullYear() - FOUNDED_YEAR;
}

// Fixed at 50 (the workshop is set in 2026) so it always matches the
// "Fifty years" in WHO_WE_ARE, instead of drifting with the clock.
export const STATS: { value: string; label: string }[] = [
  { value: "50", label: "Years of arborist experience" },
  { value: "18,000+", label: "Trees cared for" },
  { value: "3", label: "Generations of family arborists" },
  { value: "4.9 ★", label: "Average customer rating" },
];

export type Credential = {
  id: string;
  org: string;
  credential: string;
  shape: "seal" | "shield" | "ribbon";
};

export const CREDENTIALS: Credential[] = [
  { id: "cas", org: "Cascadia Arboricultural Society", credential: "Certified Arborist", shape: "seal" },
  { id: "ptca", org: "Pacific Tree Care Alliance", credential: "Accredited Member", shape: "shield" },
  { id: "nwtri", org: "Northwest Tree Risk Institute", credential: "Risk Assessment Qualified", shape: "seal" },
  { id: "esc", org: "Evergreen Safety Council", credential: "Climber Safety Certified", shape: "ribbon" },
  { id: "licensed", org: "Licensed & Insured", credential: "OR CCB #000000", shape: "shield" },
];

export const TESTIMONIALS: { quote: string; name: string; place: string }[] = [
  {
    quote:
      "A windstorm dropped half a Douglas fir onto our garage. Arbor Forge had a crew out the next morning and left the yard cleaner than they found it.",
    name: "Dana R.",
    place: "Lake Oswego, OR",
  },
  {
    quote:
      "Their arborist talked us out of removing our old maple. Two seasons after a careful prune, it's healthier than it's been in years.",
    name: "Marcus T.",
    place: "Vancouver, WA",
  },
  {
    quote: "Booked online on a Sunday night, paid with my card, and the stump was gone by Tuesday. Easiest contractor I've hired.",
    name: "Priya S.",
    place: "Portland, OR",
  },
];

export const STEPS: { title: string; body: string }[] = [
  { title: "Book online", body: "Pick a service and a time that suits you, then pay online any time before your visit." },
  { title: "Arborist visit", body: "A certified arborist assesses your trees and walks you through the plan." },
  { title: "Job done", body: "Our crew does the work safely and hauls away every branch." },
];

export const WHO_WE_ARE = {
  heading: "Who we are",
  paragraphs: [
    `Arbor Forge started in ${FOUNDED_YEAR} with one climber, one truck and a lot of Douglas firs. Fifty years and three generations later, we're still a family company, and still the people neighbours call when a big tree needs careful hands.`,
    "Every crew is led by a certified arborist, and every climber trains to the same safety standard before they leave the ground.",
  ],
  points: [
    "Certified arborists on every crew",
    "Tree risk assessment qualified",
    "Licensed, bonded and insured",
  ],
};

export const PHOTOS = {
  hero: {
    src: "/photos/hero-maples.jpeg",
    alt: "Sunlit big-leaf maples over a gravel lane in a Pacific Northwest neighbourhood",
    width: 2336,
    height: 1752,
  },
  climber: {
    src: "/photos/climber.jpeg",
    alt: "Arborist in a climbing harness and helmet with a chainsaw high on a Douglas fir",
    width: 1752,
    height: 2336,
  },
  planting: {
    src: "/photos/planting.jpeg",
    alt: "Newly planted, staked cedars along a driveway",
    width: 2336,
    height: 1752,
  },
} as const;
