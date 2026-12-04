# Joey's Pet Studio — Pet Grooming App (iPad)

Read this whole file before writing any code. It describes what to build, how it should look,
and the order to build it in. When something here is unclear, ask the owner before guessing.

## 1. What this app is

A pet grooming app for iPad (landscape) for a small pet grooming shop in Malaysia. The shop offers **two services only**:

1. **Bath** (basic wash, priced by pet size)
2. **Pet Hotel** (overnight boarding, priced per night by room type)

Staff use it at the counter to: take bookings, see which pet is in which hotel room, keep
customer & pet records, take payment, and send **WhatsApp reminders** (prepared messages, sent by hand).

- Users: one user is enough for now (the owner, Joey). The iPad signs in once with the shop account; after that the app
  opens straight to a 4-digit PIN pad (no "choose your name" step). The data model still allows more staff later.
- Language: **English UI**. Customer-typed text (names, notes) may be English or Chinese — store as typed.
- Locale: timezone `Asia/Kuala_Lumpur`, currency `MYR` (show as `RM 56.00`), dates like `Sat 28 Nov`, times 24h `15:00`.
- Phone numbers: store in E.164 (`+60123456789`), display as `012-345 6789`.

## 2. Tech stack

| Part | Choice |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| Styling | Tailwind CSS + shadcn/ui components |
| Calendar/timeline | Build with CSS grid (no heavy calendar library unless asked) |
| Icons | lucide-react (thin outline icons only) |
| Database, auth | Supabase (Postgres, Row Level Security). No file storage needed — pets use avatars, not photos |
| Scheduled jobs | Supabase Edge Functions + `pg_cron` |
| WhatsApp | `wa.me` links with prepared messages (staff press Send; no paid API) |
| Hosting | Vercel |
| Install on iPad | PWA ("Add to Home Screen"), landscape, full screen |

Rules:
- Never put secret keys (Supabase service role, WhatsApp token) in client code. Use Supabase secrets / Vercel env vars.
- Turn on Row Level Security for every table.
- Grant table permissions to `authenticated` explicitly for every new table (newer Supabase projects do not do it
  automatically). Never grant anything to `anon`.
- Ask before adding any new paid service or large dependency.

## 3. Design system (match exactly)

Style: **soft grey** (the owner chose it from a reference screenshot). Clean, very light grey page, white rounded
cards with a very soft shadow, near-black text and near-black filled buttons, fine 1px hairline borders, lots of white
space, no gradients, no paper texture. Colour comes only from **small soft accents** (lilac, butter yellow, mauve,
orange, mint, sky) on stat cards, tags and calendar blocks, plus one **orange highlight** for the input being typed
in and the "now" line. Stat cards on Home and Pet Hotel are softly filled (lilac, orange, yellow, mauve;
`StatCard fillClass`). A few small paw prints are welcome as decoration (🐾 after the Home greeting, a light
`PawPrint` icon in empty states and empty room tiles); no other emoji.

Interaction (same as the lash app): anything tappable turns soft grey (`accent-soft`) on hover and while
pressed, and things with a full outline also get a darker grey edge (rules in `globals.css`, add `keep-bg` to opt out).
Filled black buttons lighten to `#3A3A3C` and have a soft shadow. Colour-tag blocks get a dark ring instead.
Inputs get an orange edge (and a faint orange glow) on hover and while typing.
PIN keys are round (76px), fill black while pressed; dots pop in and shake red on a wrong PIN.

### Colours
| Token | Value | Use |
|---|---|---|
| `bg` | `#F4F4F6` | Page background (very light grey) |
| `card` | `#FFFFFF` | Cards, sidebar (rounded cards get `0 1px 2px rgba(0,0,0,.03), 0 4px 16px rgba(0,0,0,.04)`) |
| `border` | `#ECECEF` | Card borders, dividers, always 1px (`#F2F2F4` for inner row lines) |
| `line-strong` | `#D1D1D6` | Dashed "add"/"empty" borders, chevrons, empty PIN dots, paw prints, hover edge |
| `text` | `#1C1C1E` | Main text (near-black) |
| `muted` | `#6E6E73` | Secondary text, labels |
| `accent` | `#1C1C1E` | Primary buttons, selected day / today pill, links (hover `#3A3A3C`) |
| `accent-soft` | `#EFEFF2` | Selected nav item, selected chips, segmented track, hover/press background (text on it `#1C1C1E`) |
| `highlight` | `#F06A1D` | Edge of the input being typed in, "now" line (orange text: `#C2410C`) |
| `today-col` | `#F7F1FD` | Today column on timelines (light lilac) |
| `success` | `#34C759` | Switches, "free" dots (green text: `#1E7A3C`) |
| `danger-bg / danger` | `#FFF1F0` / `#C4291C` | Allergy and warning tags |
| `warn-bg / warn` | `#FFF6D6` / `#7A5200` | Soft warnings |

**Colour tags** (staff pick one per booking; shown on calendar & hotel timeline):
| Tag | Soft fill | Strong (dot/border) |
|---|---|---|
| pink (mauve) | `#F5E9EF` | `#B4889B` |
| peach (orange) | `#FDECDF` | `#F28C4E` |
| yellow (butter) | `#FCF4D2` | `#EAC524` |
| mint | `#E3F4EA` | `#6CC08C` |
| sky | `#E6EEFC` | `#7EA5E6` |
| lavender (lilac) | `#F3E7FB` | `#C681E6` |
| grey | `#F0F0F2` | `#B8B8BE` (also used for checked-out stays) |

Text on any tag fill is always `text` (`#1C1C1E`). Keep contrast ≥ 4.5:1.

### Type
- Font: **Inter** (Google Fonts), fallback `system-ui`. Add `Noto Sans SC` as fallback for Chinese names.
- Page title 26px/700 · Section title 18px/700 · Body 14px · Small 12–13px · Section labels 12px/700, uppercase, letter-spacing 0.06em, `muted`.

### Shape & spacing
- Card radius 16px, input/button radius 12px, pills fully rounded.
- Page padding 22–26px, gaps 12–18px.
- **Touch targets at least 44px tall.** Primary buttons 44–54px tall.

### Layout
- Designed for iPad landscape (1180 × 820 CSS px) — must also work on larger iPads.
- Left **sidebar** 220px, card colour, right border. Top: round shop logo (84px) + "Joey's Pet Studio" + "Pet Boarding · Bath".
- Sidebar items (icon + label, 46px tall, selected = `accent-soft` bg + bold text, other icons muted):
  **Home · Bookings · Pet Hotel · Customers · Checkout · Settings**
- "New Booking" primary button always at the top-right of Home, Bookings and Pet Hotel.

## 3b. Pet avatars (no photos)

Pets never have uploaded photos — this keeps the app simple and free (no file storage).
- Every pet shows a **round avatar**: a simple outline dog or cat face icon (or the pet's first letter)
  on a soft background colour.
- Background colour = one of the colour-tag soft fills (pink, peach, yellow, mint, sky, lavender, grey);
  icon/letter colour = `text`.
- Default when a pet is created: dog icon for dogs, cat icon for cats, colour picked automatically from the
  pet name (same name → same colour). Staff can change icon and colour on the pet profile.
- Sizes: 38–44px in lists, 72px on the pet profile header.
- Build one reusable `PetAvatar` component used everywhere.

### Phone layout (same app, responsive)
One codebase for iPad and iPhone. Below 768px wide:
- Sidebar becomes a **bottom tab bar** (Home · Bookings · Hotel · Customers · Checkout), 82px, icons + labels. Settings opens from the Home header.
- Header: page title + round black "+" (New Booking); Lock and Settings are round outlined buttons next to it on Home.
- Home: 4 small stat cards (2×2), Today list, Hotel rooms as 4×2 mini tiles.
- Bookings: week strip, staff segmented control (All / each staff), vertical list of booking cards (time left, staff tag on card).
- Pet Hotel: 3 stat cards, compact 7-day timeline (room code + bars with pet name only, today column + now line), then "Today's check-ins & outs" list.
- New Booking: one scrolling page — pet card (allergy warning), Bath/Hotel segmented, room grid 4×2 (Free/Full/Booked), 2-week range calendar, check-in/out, add-on chips, colour tag, WhatsApp toggle, sticky **Confirm · RM total**.
- Pet Profile: centred avatar, name, details, buttons WhatsApp · Checkout · Book, tags, owner's pets chips + Add pet, Owner card, Care notes, Visit history.
- Checkout: size segmented control, category chips, add-on grid (2 columns), bill card, 4 payment buttons in one row, **Charge RM …**, then Send receipt on WhatsApp.

## 4. Screens

Design mockups exist for every screen below — follow their layout.

### 4.1 Staff PIN login
- Shop logo + 4-digit PIN pad (big buttons) straight away. No staff list: the PIN alone decides who is unlocked.
  Wrong PIN shakes. 5 wrong PINs on an iPad = wait 1 minute.
- Auto-lock after 10 minutes idle.

### 4.2 Home
- Greeting ("Good morning, Joey!") + date + count of today's bookings.
- 4 stat cards (white, coloured dot + label + big number): **Bookings today · Staying tonight · Check-outs today · WhatsApp reminders sent**.
- Left card: today's bookings list (time, pet initial avatar, pet name, breed · service, status pill). "Open calendar ›".
- Right card: hotel rooms as small tiles (room code + pet name, or dashed "Empty"). "Timeline ›".

### 4.3 Bookings (calendar)
- Week strip (Mon–Sun, selected day = black). Day / Week / Month toggle (Day view first).
- **Day view**: one column per staff member + "Unassigned"; time axis 10:00–18:00 (from opening hours); booking cards
  placed by start/end time, coloured by colour tag (soft fill + 6px left border in strong colour), showing pet, breed · service,
  status (Confirmed · Reminder sent / Pending / In progress / Done).
- Tap a card (or a hotel bar) → **Booking details** sheet: pet, service, date/time, staff, owner phone, reminder status, price;
  buttons Edit · Pet profile · Checkout · **Cancel booking** (red, soft red background).

### 4.4 Pet Hotel (timeline)
- 4 stat cards: Rooms · Staying tonight · Check-outs today · Empty.
- Grid: one row per room (code + room type), 7 day columns (header shows weekday + date; today = black pill).
- Each stay is a bar from check-in to check-out time (half-day offsets), coloured by its colour tag:
  dot + pet name, then `26/11 – 30/11 · 4 nights`. Future bookings = white bar with dashed border.
  Checked-out = grey. Empty row shows "Empty · tap to check a pet in".
- Today column tinted `today-col`, plus a 2px orange **now line** at the current time (moves live).
- Legend at the bottom. Swipe/arrows to move weeks.

### 4.5 New Booking (large modal, 3 columns)
1. **Left – ① Choose pet**: Pets / Members toggle, search (pet name, owner, phone), tabs Recent · New · Birthdays · A–Z,
   list rows (initial avatar, name, breed, owner · phone, tags like VIP). "+ New pet / customer".
2. **Middle**:
   - ② Service: segmented **Bath / Hotel**.
   - ③ Room (Hotel only): room cards with green "Free" / grey "Full" / "Booked from 29/11". Full rooms are disabled.
   - ④ Dates: two-week mini calendar with range highlight; check-in / check-out time pickers; auto "N nights".
     For Bath: date + start time; duration comes from the pet's size.
   - Add-ons as toggle chips. Colour tag picker.
3. **Right – Summary** (like a receipt): pet + owner, **allergy warning in red**, service/room/dates/nights,
   price lines, Total, WhatsApp reminder toggle, notes, big **Confirm booking** button.

### 4.6 Customers / Pet profile
- Left: customer list with search (name or phone), "+" to add a customer.
- Right: pet header (avatar, name, breed · sex · age · weight · size, tags) with buttons WhatsApp · Checkout · New Booking.
- Row "Ms Tan's pets": switch between the owner's pets, "+ Add pet".
- Tags: allergies (red), behaviour warnings (orange), neutered (grey).
- Cards: **Owner** (name, phone, member level, points, total spent, Edit) and **Care notes** (bath, shampoo, hotel, food, Edit).
- **Visit history** list (status, service, date · staff, note).
- No vaccine section.

### 4.7 Checkout
- Left: size toggle (Small / Medium / Large), category chips (Bath · Hotel · Add-ons · Products), item cards grid (tap to add, black check when added).
- Right: bill — customer, line items (remove ×), Subtotal, member discount, **Total**,
  payment method 2×2: **Cash · Card · DuitNow QR · Touch 'n Go**, big **Charge RM …** button; after payment the receipt has a **Send receipt on WhatsApp** button.
- Phase 1: payment is recorded manually (staff confirm the customer paid). No payment gateway yet.
- **Discount** (added on request): under the member discount, **Add discount** opens quick chips 5% · 10% · 15% · 20%,
  or type a % or an RM amount. It comes on top of the member discount (the % is of what is left after it) and can't be more
  than the bill. `invoices.discount` is the whole discount; `extra_discount` / `extra_discount_label` ("10%", empty for RM)
  hold the counter part. Receipts show "Member discount" and "Discount (10%)" as separate lines.
- **Walk-in** (added on request): Choose customer › **Walk-in customer** opens a small form with optional Name and Phone.
  No phone = the bill goes to the shared hidden "Walk-in" customer (`customers.is_walkin`, no phone) and the typed name is
  kept on `invoices.walkin_name`; the receipt shows "Name (walk-in)" and has no WhatsApp button.
  With a phone = `record_payment` finds that customer or saves a new one, so the receipt can go on WhatsApp.
  The Walk-in row is hidden from the Customers list.
- **Print & Share** (added on request): every receipt has **Print** (iPad print sheet / AirPrint; only a plain
  black-and-white copy goes on paper; its width follows Settings › Receipts › **Paper size**: 58mm roll, 80mm roll
  (default) or A4, saved as `paper` in settings key `receipt`) and
  **Share** (the share sheet with the receipt as a PNG picture: WhatsApp, AirDrop, Save Image; computers download it).
  Both use `receiptData()` in `src/lib/receipt.ts`, so they match the screen (walk-ins, discounts, refunds).
- **Receipt layout** (added on request, same as the lash app's receipt, but no logo): shop name, registration
  no. (Settings › Shop details › Registration no., e.g. SSM) and WhatsApp number, green **Paid** pill (+ "Partly refunded"),
  then dashed sections: Receipt no. · Date · Customer · Pet · Served by | items | Subtotal, discounts, big **Total**, Paid by |
  refunds | "Thank you for visiting!" (or the Receipts footer). Buttons sit under the card. Credit notes use the same layout.

### 4.8 Settings (iPad Settings style)
- Left menu in 3 grouped white cards, text + chevron only (**no coloured icons**):
  Shop details · Opening hours | Services & Prices · Hotel rooms · Staff & PIN | WhatsApp messages · Payment methods · Receipts · Data & backup.
- Receipts: printing paper size (58mm roll · 80mm roll · A4) and the message at the bottom of receipts.
- Services & Prices: Bath prices by size (Small 0–10 kg, Medium 10–25 kg, Large 25 kg+, Cat) with duration;
  Hotel price per night by room type; default check-in 15:00 / check-out 12:00; add-ons with prices. Save button.
  - Baths and Hotel room types can be **added, renamed, edited and switched on/off** (added on request).
    Several baths per size are allowed (e.g. "Bath + Haircut"); New Booking then asks "Which bath" and the booking
    stores `bath_service_id`. A room type has a name, "for" size (`code`) and price; it can only be switched off when no
    active room uses it. Old bookings keep their saved price.
- Only the owner role can open Settings.

### 4.9 Stock (products the shop sells) — added on request
- Settings › Stock (owner only): stock in by **batch** (quantity + expiry date), write off expired / damaged
  stock, correct counts, low-stock minimum per product, history of every change.
- Checkout sells from the batch that **expires first**; expired stock can't be sold; you can't sell more than
  is in stock. Product cards show "N in stock" / "Out of stock".
- Warnings (owner): expired, expiring within 30 days, low / out of stock — on the Stock page and Home.
- Bills and receipts list **services first, then products**, numbered 1., 2., 3. …
- Checkout's size row is Small · Medium · Large · **Other services** (no "Cat"); other services are a
  service kind managed in Settings › Services & Prices.

### 4.10 Refunds and credit notes — added on request
- Rule (also how LHDN e-Invoice works): an invoice is **never changed, deleted or renumbered**. A refund is a
  separate **credit note** with its own number (`CN-000001`) that points at the invoice (`INV-000001`).
- Every invoice gets an `invoice_no` automatically (gapless running number, shown on the receipt).
- Checkout › **Past receipts**: find a receipt by number, name or phone; open it to resend or refund.
- **Refund** (owner only) on a receipt: choose items and how many, or "Amount only"; reason chips
  (Not happy with service · Product returned · Charged too much · Changed mind · Other); how the money goes back
  (Cash · Card · DuitNow QR · Touch 'n Go); note; "Put returned products back in stock" switch.
- Item refunds give back what the customer paid (member discount taken off). Never more than was paid, per item and in total.
- The receipt then shows "Partly refunded" / "Refunded", the credit notes and the amount after refunds.
  The credit note can be sent on WhatsApp (template "Refund (credit note)"). Total spent on the Owner card subtracts refunds.

## 5. Data model (Supabase / Postgres)

Use English codes for all fixed values; the UI shows the labels.

```
staff(id, name, role['owner','staff'], pin_hash, active, created_at)
customers(id, name, phone_e164 UNIQUE nullable (only the walk-in row), is_walkin bool, member_level['none','vip','vvip'], points, notes, created_at)
pets(id, customer_id→customers, name, species['dog','cat'], breed, sex['male','female'], birth_date,
     weight_kg, size['small','medium','large','cat'], neutered bool, allergies text, behaviour_notes text,
     care_notes jsonb, avatar_icon['dog','cat','initial'], avatar_color, tag_color, created_at)
room_types(id, code['small','medium','large','cat'], label, price_per_night)
rooms(id, code 'A1', room_type_id→room_types, active, sort_order)
services(id, kind['bath','addon','product'], name, size nullable, price, duration_min, active)
bookings(id, pet_id, customer_id, kind['bath','hotel'], staff_id nullable, room_id nullable,
         start_at timestamptz, end_at timestamptz, status['pending','confirmed','in_progress','done','checked_out','cancelled'],
         tag_color, notes, whatsapp_reminder bool, reminder_sent_at, created_by, created_at,
         cancelled_at, cancelled_by→staff, cancel_reason['customer_asked','no_show','pet_unwell','shop_closed','other'], cancel_note)
booking_addons(booking_id, service_id, price)
invoices(id, invoice_no 'INV-000001', booking_id nullable, customer_id, walkin_name nullable, extra_discount, extra_discount_label, subtotal, discount, total, payment_method['cash','card','duitnow_qr','tng'],
         paid_at, created_by)
invoice_lines(invoice_id, description, qty, unit_price, amount)
credit_notes(id, credit_no 'CN-000001', invoice_id, customer_id, amount, refund_method, reason, note, restocked, refunded_at, created_by)
credit_note_lines(credit_note_id, invoice_line_id nullable, line_no, description, qty, amount)
document_numbers(kind['invoice','credit_note'], prefix, last_no)   -- gapless running numbers
settings(key, value jsonb)   -- opening hours, default check-in/out times, reminder time, shop details
message_log(id, booking_id, to_phone, template, status['queued','sent','failed'], error, sent_at)
```

## 6. Business rules

- **Nights** = number of calendar nights between check-in date and check-out date. Check-out after the set
  check-out time (default 12:00) adds one night. Show a warning, let staff override.
- **No double booking**: a room cannot have two hotel bookings whose times overlap. Enforce in the database
  (exclusion constraint on `room_id` + `tstzrange(start_at, end_at)` for active statuses) and in the UI.
- Bath duration and price come from the pet's size; hotel price from room type × nights; add-ons added on top.
- Member discount % comes from settings (VIP / VVIP).
- Allergy and behaviour notes must appear in red/orange on New Booking, booking details and Checkout.
- All times stored in UTC, shown in `Asia/Kuala_Lumpur`.

### Cancelling a booking
- "Cancel booking" opens a confirm dialog: title "Cancel this booking?", booking summary, **reason chips**
  (Customer late · Customer asked · No-show · Pet unwell · Shop closed · Other), optional note, toggle **"Tell the owner on WhatsApp"** (on by default),
  info text, buttons **Keep booking** (grey) and **Cancel booking** (red `#D70015`).
- On cancel: set `status = 'cancelled'`, save `cancelled_at`, `cancelled_by`, `cancel_reason`, `cancel_note`. **Never delete the row.**
- The time slot / hotel room becomes free immediately (cancelled bookings are excluded from the overlap constraint).
- No reminder is sent for cancelled bookings; if the toggle is on, offer the prepared cancellation message on WhatsApp.
- Cancelled bookings are hidden from the calendar and hotel timeline by default ("Show cancelled" filter), but stay in the pet's
  visit history with a grey "Cancelled" pill and the reason.
- **Restore**: owner can restore a cancelled booking if the slot/room is still free.
- Bookings that already started (In progress / checked in) or a bath marked Done but **not paid** can still be cancelled;
  the dialog then shows a yellow note. Paid bookings can't be cancelled (use a refund). If a deposit was paid, show "Record refund" (manual, phase 1).
- "No-show" is counted per customer and shown on the customer profile (e.g. "2 no-shows"). "Customer late" (cancel or move reason)
  is counted the same way ("Late 2 times").

### Changing the time (customer late, leaving early, staying longer) — added on request
- Booking details › **Change time** (any unlocked staff). Baths: not for cancelled or paid ones. Hotel stays: any time except
  cancelled, **also after they are paid / checked out**. RPC `change_booking_time`.
- Bath: quick chips **+15 min · +30 min · +1 hour · Other time…** (date + start); length and staff stay the same. Warn (don't block)
  if the staff member has another bath then. A started bath goes back to **Confirmed**.
- Hotel: **− 1 night (leave early) · + 1 night (stay longer)** or pick dates **and times** (check-out after the set time adds a night).
  Once checked in (or paid), only the check-out can change.
- Extending a **paid** stay (added on request): the first receipt never changes. `bookings.paid_nights` holds the nights paid;
  the stay goes back to Checked in and details show "To pay · N extra nights" with a **Pay extra** button. Checkout then bills only
  the extra nights on a new receipt (`record_payment` allows a second invoice for a hotel stay only while `nights > paid_nights`).
  A paid stay made shorter shows a note to use **Refund** on the receipt.
  Nights and room price are worked out again; the room can't be extended into another pet's stay (overlap rule).
- Reason chips: Customer late · Customer asked · Shop's choice · Other. The first move saves `original_start_at` / `original_end_at`
  (details show "Moved from 14:00 · Customer late"); `moved_at`, `moved_by`, `move_reason` hold the last move.
- After saving, if "Tell the owner on WhatsApp" is on, offer the **Time changed** template.

## 7. WhatsApp messages (sent by hand — free)

The owner chose **not** to use the paid Meta WhatsApp Cloud API. Messages are sent by hand instead:
- Settings › **WhatsApp messages** holds editable templates (booking confirmed, reminder the day before,
  pet ready for pick-up, receipt, refund, booking cancelled, time changed) with blanks like `{owner}`, `{pet}`, `{when}`, `{total}`, `{items}`.
  Saved in `settings` key `whatsapp_templates`; empty = use the built-in default text.
- A "Send" button fills in the template and opens `https://wa.me/<number>?text=<message>`; staff press Send in WhatsApp.
- Home shows **Reminders for tomorrow** (bookings with `whatsapp_reminder = true`). Sending one sets `reminder_sent_at`.
- Booking details: buttons Confirmed · Reminder · Ready. Checkout receipt: **Send receipt on WhatsApp**.
  Cancel: if "Tell the owner on WhatsApp" is on, show a "Send message on WhatsApp" button after cancelling.
- No WhatsApp token or Edge Function is needed. (If the shop later wants automatic sending, revisit Meta Cloud API.)

## 8. Build order (finish and test each step before the next)

1. Project setup: Next.js + Tailwind + shadcn/ui, design tokens from section 3, sidebar layout, PWA manifest.
2. Supabase: tables, RLS, seed data (8 rooms A1–A3 small, B1–B2 medium, C1 large, K1–K2 cat; a few sample pets).
3. Staff PIN login.
4. Customers & pet profile (add/edit customer, add pet, care notes, history).
5. Bookings calendar + New Booking modal (bath and hotel, availability check).
6. Pet Hotel timeline (with now line).
7. Checkout (manual payment record, receipt).
8. Settings (services & prices, rooms, staff, opening hours).
9. WhatsApp messages (manual: templates + wa.me links).
10. Home dashboard stats.

Later (do not build unless asked): reports, packages/points rules, payment gateway (HitPay / Fiuu etc.),
daily hotel updates with photos, e-Invoice.

## 9. Working rules for Claude

- Explain each step in simple words; the owner is learning. Show which command to run and why.
- Ask before deleting data, changing the database schema in production, or adding paid services.
- Keep components small and reusable (`StatCard`, `TagPill`, `RoomTimeline`, `BookingCard`, `PinPad`).
- Test on an iPad-sized viewport (1180 × 820) after every screen.
- Commit to Git after each finished step with a clear message.
