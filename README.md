# Joey's Pet Studio

Pet grooming and pet hotel app for iPad (installable web app). See `CLAUDE.md` for the full plan.

## Run it on your computer

You need Node.js 20 or newer.

```bash
npm install
```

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

After file 3 you should see a small table of counts (rooms 8, pets 5, and so on).
The prices and PINs in the seed file are examples: change them before the shop uses the app.

## Where things are

- `src/app/globals.css`: colours, fonts, sizes (the design tokens)
- `src/app/(app)/`: one folder per screen (Home, Bookings, Pet Hotel, ...)
- `src/components/layout/`: sidebar, phone tab bar, page header
- `src/components/ui/`: shadcn/ui building blocks (buttons, switches, ...)
- `supabase/`: database tables, security rules and sample data
- `public/logo.svg`: shop logo (placeholder; replace with the real logo)
