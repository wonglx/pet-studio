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

## Where things are

- `src/app/globals.css`: colours, fonts, sizes (the design tokens)
- `src/app/(app)/`: one folder per screen (Home, Bookings, Pet Hotel, ...)
- `src/components/layout/`: sidebar, phone tab bar, page header
- `src/components/ui/`: shadcn/ui building blocks (buttons, switches, ...)
- `public/logo.svg`: shop logo (placeholder; replace with the real logo)
