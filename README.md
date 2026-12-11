# Arbor Forge

A booking app for Arbor Forge, a tree-care company. Customers create an account, book an appointment from a calendar, and pay by card (saving the card if they want to). An admin manages appointments, the service catalogue and the technician directory.

The app is the starting point for a **Stripe upgrade workshop**. It is deliberately pinned to Stripe API version **`2024-06-20`** and uses PaymentIntents with the classic **Card Element**. [docs/stripe-integration.md](docs/stripe-integration.md) maps every Stripe touchpoint.

## Local development

Use Node.js 22.13 or newer.

```sh
npm ci
cp .env.example .env.local   # then add your Stripe test keys and an admin password
npm run seed                 # creates the admin account, services and technicians
npm run dev
```

Open [localhost:3000](http://localhost:3000).

- **Customers:** sign up at `/signup`, then book at `/book`.
- **Admin:** log in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env.local` to reach `/admin`.
- **Starting over:** delete `data/`, then run `npm run seed` again.

Use Stripe **test mode** keys only. Test cards are listed in the integration map.

## Deploying on Vercel

Connect a libSQL database through the [Turso Cloud integration](https://vercel.com/marketplace/tursocloud). It adds `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` to your Vercel environment. Keep the Turso token server-side. If you enable this for previews, use a separate database so preview changes stay out of production. Previews without a database can build, but their database-backed pages need a connection to run.

Vercel's build initializes the schema and populates an empty catalog with sample services and technicians. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in Vercel to seed the admin account as well. Running the seed again preserves existing rows and passwords. To initialize a database manually, set the Turso variables locally in an ignored `.env.local` or in the shell and run `npm run seed` (add `-- --catalog-only` for the catalog without an admin). Without Turso variables, local development uses the SQLite file.

## Booking rules

- **Weekdays:** 8 AM–4 PM, in two-hour slots.
- **Weekends:** 10 AM–4 PM, plus a **25% weekend premium**.
- **Technicians:** a slot is open while a qualified, active technician is free. One is assigned automatically, and the admin can reassign.
- **Booking confirms the slot:** a new appointment is `booked` straight away, and keeps its slot until it's cancelled. No payment is needed.
- **Paying:** customers pay later, in full, from **My appointments**, before or after the visit.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server. |
| `npm test` | Run the Vitest suite (domain logic and Stripe calls against a fake client). |
| `npm run seed` | Create the admin account and sample catalogue (safe to re-run). |
| `npm run theme:build` | Rebuild the Astryx themes (`arbor-forge`, `arbor-canopy`, `arbor-sand`) after editing one. |
| `npm run build` | Production build. |

## Code map

| Path | What's there |
|---|---|
| `lib/` | Domain logic, plain TypeScript and tested: calendar, pricing, availability, appointments, auth. |
| `lib/stripe/` | All server-side Stripe code. |
| `components/stripe/` | The Card Element and the browser-side confirmation calls. |
| `app/(site)/` | Customer pages: the landing page at `/`, `/services`, booking and account pages. |
| `app/not-found.tsx` | The 404 page: the pixel-art maple scene. |
| `components/marketing/` | The landing page's sections (hero, stats, credential badges, who we are, services, how it works, testimonials, closing call to action). |
| `components/booking/` | The `/book` wizard: Service → Date & time → Details & pay, the slide between steps, and the faint tree backdrop. |
| `lib/booking-steps.ts`, `lib/address.ts` | The wizard's step logic, and the job address parts and validation (stored as one formatted line). |
| `lib/marketing-content.ts` | **Fictional workshop content**: the landing page's history, stats, made-up organisations and reviews. |
| `app/admin/` | Admin pages. |
| `app/api/webhooks/stripe/` | Optional webhook. |
| `themes/arbor-forge/` | The brand theme (Astryx). |
| `lib/pixel-art.ts`, `components/pixel/` | The 404 scene's sprites (text grids) and the SVG that draws them. The leaf falls with SVG animation and stays still for reduced motion. |
| `themes/arbor-sand/` | The tan theme for the 404 page (`components/SandBand.tsx`). |
| `themes/arbor-canopy/` | A nested green theme that gives light text over the landing page's photos (`components/CanopyBand.tsx`). |
| `public/photos/` | Landing page photos (AI-generated). |
| `public/brand/` | The lockup and AF badge from the brand doc. The badge also makes `app/icon.png`. |

## Design system

The app uses [Astryx](https://astryx.atmeta.com/) with a custom Arbor Forge theme that extends Neutral. Import components from their subpaths, such as `@astryxdesign/core/Button`. Run `npx astryx component Button` for props and examples.
