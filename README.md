# SwiftCare

**A connection direct to heart.**

SwiftCare is a healthcare cost-comparison prototype for medicines and diagnostic tests. Patients can compare brand and generic prices, browse test benchmarks, estimate a basket, save price alerts, and complete a simulated cashless checkout with a printable invoice.

**Live prototype:** https://stellar-syrniki-dc2679.netlify.app

## What SwiftCare includes

- **Compare:** search medicines and browse 42 diagnostic tests across seven categories. The catalog includes sample partner pricing and clinical references; availability and prices should be confirmed with providers.
- **Medicine alternatives:** compare brands with generic options using salt and strength information. Live lookups can use NLM RxNorm and openFDA, with local catalog fallbacks.
- **Care Cost Estimator:** review estimated prices and savings, choose cashless or insurance-deductible mode, and compare pickup routes.
- **Checkout and invoices:** review the basket, select a payment method, confirm checkout, and print or save a SwiftCare price-snapshot invoice. The Orders page retains checkout records and invoices when available.
- **Saved Alerts:** save medicine price targets and manage alerts.
- **Directory:** view the SwiftCare Nagpur sample partner catalog and request nearby pharmacy/lab listings using one-time browser location. TomTom Places is preferred when configured; OpenStreetMap Overpass is used if the TomTom key is absent or unavailable. Nearby listings are informational and do not include SwiftCare pricing or stock.
- **3D scenes and motion:** Three.js visualizations, Motion transitions, and a startup loader. The loader shows Team Neurix and the credits “Coded by Abhinav Wattamwar” and “Database handled by Vipin Joshi”; when motion is enabled, it displays for three seconds.
- **Login:** Supabase authentication options include email and supported identity providers.

## Technology

| Area | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4 |
| Motion and visuals | Motion (`motion/react`), Three.js, Lucide React |
| Auth and persistence | Supabase Auth and PostgreSQL with Row-Level Security |
| Clinical references | NLM RxNorm / RxNav and openFDA, with local fallback data |
| Nearby places | TomTom Places Discover (optional key) and OpenStreetMap Overpass fallback |
| Tests and checks | TypeScript (`npm run lint`), `node:test` with `tsx`, Vite production build |
| Hosting | Netlify prototype; Vite can also be deployed to other static hosts |

## Getting started

**Requirements:** Node.js and npm.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and configure the Supabase URL and publishable key. To prefer TomTom for nearby listings, add `VITE_TOMTOM_API_KEY` to `.env.local` as well. Without it, nearby search falls back to OpenStreetMap.

   Vite `VITE_` variables are included in the browser bundle. Restrict a TomTom key to your deployed domain and the Places Search product. TomTom recommends a proxy for production frontend integrations.

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Type-check and run the production build:

   ```bash
   npm run lint
   npm run build
   ```

The browser must grant location permission for nearby search. Geolocation generally requires HTTPS, except on localhost. OpenStreetMap place data is community-maintained, may be incomplete or out of date, and should be confirmed with the provider. SwiftCare keeps the requested coordinates in session memory and does not send them to Supabase.

## Team

- **Team:** NEURIX
- **Team leader:** Abhinav Wattamwar
- **Database:** Vipin Joshi
- **Domain:** Addressing healthcare
- **Problem statement:** Build a healthcare cost-comparison platform that helps patients identify affordable medicines and diagnostic services using maintained sample or publicly available data.
