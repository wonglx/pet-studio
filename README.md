# Joey's Pet Studio

Pet grooming and pet hotel app for iPad (installable web app). See `CLAUDE.md` for the full plan.

## Run it on your computer

You need Node.js 20 or newer.

```bash
npm install
```

Copy `.env.example` to `.env.local` and fill in your Supabase Project URL and publishable key.

```bash
npm run dev
```

Then open http://localhost:3000. For the iPad size, open your browser's developer tools and set the screen to 1180 × 820.

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app for development (reloads when you save a file) |
| `npm run build` | Builds the production version (what Vercel runs) |
| `npm run lint` | Checks the code for common mistakes |

## Set up the database (Supabase)

In your Supabase project, open **SQL Editor**, then for each file below: open the file on GitHub, copy all of it, paste it into a new query, and press **Run**. Run them in this order:

1. `supabase/migrations/20261128000001_tables.sql`: creates the tables
2. `supabase/migrations/20261128000002_security.sql`: turns on Row Level Security
3. `supabase/seed.sql`: adds sample data (8 rooms, prices, staff, a few customers and pets)
4. `supabase/migrations/20261128000003_staff_pin.sql`: staff PIN login (step 3)
5. `supabase/migrations/20261128000004_pin_only.sql`: PIN only, no "choose your name" step
6. `supabase/migrations/20261128000005_table_permissions.sql`: what the signed-in app may do with each table
7. `supabase/migrations/20261128000006_bookings.sql`: booking prices, create / edit / cancel / restore (step 5)
8. `supabase/migrations/20261128000007_checkout.sql`: record payments with member discount (step 7)
9. `supabase/migrations/20261128000008_settings.sql`: owner-only settings, staff and PIN rules (step 8)
10. `supabase/migrations/20261129000009_other_services.sql`: "Other services" in Settings and Checkout
11. `supabase/migrations/20261129000010_stock.sql`: stock with expiry dates, numbered receipts

After file 3 you should see a small table of counts (rooms 8, pets 5, and so on).
The prices and PINs in the seed file are examples: change them in Settings before the shop uses the app.

## Signing in

1. **Once per iPad:** sign in with the shop account (Supabase > Authentication > Users).
2. **Every time:** the app opens straight to the PIN pad. Enter your 4-digit PIN.
3. The iPad locks after 10 minutes without a tap, or when someone presses the lock button.

## Deploying on Vercel

In the Vercel project, open Settings > Environment Variables and add the same two values
as in `.env.local`: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

## Where things are

- `src/app/globals.css`: colours, fonts, sizes (the design tokens)
- `src/app/(app)/`: one folder per screen (Home, Bookings, Pet Hotel, ...)
- `src/components/layout/`: sidebar, phone tab bar, page header
- `src/components/staff/`: PIN pad, staff avatar, sign-in state and auto-lock
- `src/components/home/`: Home dashboard (today's list, room tiles)
- `src/components/bookings/`: calendar (day / week / month), booking card, details, cancel, New Booking window
- `src/components/settings/`: the Settings pages (shop, hours, prices, rooms, staff & PIN, WhatsApp, payments, receipts, data)
- `src/components/checkout/`: item cards, bill, receipt
- `src/components/hotel/`: Pet Hotel room timeline (`RoomTimeline`)
- `src/components/customers/`, `src/components/pets/`: customer list, pet profile, forms, `PetAvatar`
- `src/components/common/`: small shared parts (`TagPill`, `SegmentedControl`, form fields)
- `src/lib/`: helpers for phone numbers, dates/money, pets, and reading/saving data
- `src/app/sign-in/`, `src/app/lock/`: shop sign-in and PIN screens
- `src/proxy.ts`: sends signed-out iPads to the sign-in page
- `src/components/ui/`: shadcn/ui building blocks (buttons, switches, ...)
- `supabase/`: database tables, security rules and sample data
- `public/logo.svg`: shop logo (placeholder; replace with the real logo)
