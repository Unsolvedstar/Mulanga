# Mulanga

A Christian covenant app for two. A static web app (no build step) that installs on phones.
Hosting: Vercel. Accounts and sync: Supabase.

## 1. Supabase
1. Create a project at supabase.com.
2. SQL Editor > New query > paste all of `supabase/schema.sql` > Run.
3. Project Settings > API Keys: copy the Project URL and the **publishable** (or `anon`) key into `js/config.js`.
   Never use the `secret` or `service_role` key.

## 2. Vercel
In this folder run:

    npx vercel --prod

Sign in when asked. Framework preset: **Other**. Leave build and output settings empty.
(Or push the folder to GitHub and import it at vercel.com/new.)

## 3. Connect the two
In Supabase: Authentication > URL Configuration. Set **Site URL** to your Vercel address
(for example `https://your-app.vercel.app`) and add the same address under **Redirect URLs**.
Without this, confirmation and password reset emails point to the wrong place.

## Us: the covenant space for two
The **Us** tab lets two people share one space. One partner creates an invite and sends the
code or link (Share or WhatsApp); the other joins with it. Both need an account.
- **Our covenant**: each writes their promises; both sign. Changing a promise means signing again. Renew yearly.
- **Daily**: mood and "today I need" check-in, a question of the day (your partner's answer shows once you answer), notes (love, thank you, sorry, can we talk?).
- **Weekly**: "Did we keep our promises?" with a closeness score from 1 to 5.
- **Together**: days-together counter and anniversary countdown, shared dreams with savings from both, date ideas and a plans list.
- **Distance**: how far apart you are (each shares a location rounded to about 1 km, only when they tap), a "meet halfway" map link, your partner's local time when it differs, and a countdown to the next visit.
- **Notifications**: each partner turns them on per phone. They say who did what (a note, a need, an answer, a signature, a new visit date) but never show note text. On iPhone they only work in the installed app (iOS 16.4 or later).

- **Faith**: a King James verse every day (`js/verses.js`, 414 passages on love, marriage, the virtuous woman and the good man). The order is reshuffled each year, so each date gets a new verse; both phones show the same one. Also a daily love challenge and a shared prayer list with answered prayers.
- **Married couples** tick "We are married" to add tasteful intimate questions, challenges, dares and game items (Hebrews 13:4).
- **Play together** (`js/together.js`): Know Me, This or That, Bible Duel, Four in a Row (live, turn by turn) and Love Dice. The loser gets a love dare.
- **The covenant lamb** (`js/mascot.js`, Three.js r170 in `vendor/`): conceived the day you both sign your covenant, grows for 280 days in a glowing bubble, then is born. Both of you can name it and dress it; clothes unlock week by week.

Bible text: King James Version (Pure Cambridge Edition), public domain (outside the UK, where it is under Crown patent).

### Notifications setup (already done for mulanga-wellness)
The `notify` server function in `supabase/functions/notify` sends them. It needs a key pair: the public
half is `vapidPublicKey` in `js/config.js`, the private half is a Supabase secret. To set up again:

    npx web-push generate-vapid-keys --json
    npx supabase secrets set --remote=<project-ref> VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=https://your-app.vercel.app
    npx supabase functions deploy notify --remote=<project-ref> --no-verify-jwt --use-api

Changing the key pair means every phone has to turn notifications on again.

Shared things live in the `couples` and `shared` tables in `supabase/schema.sql`. After changing
the schema, run the whole file again in the SQL Editor (it is safe to re-run).
Leaving a covenant, or deleting either account, deletes everything the two of them shared.

## Mulanga Plus (Paystack)
A subscription per couple: R59 a month or R499 a year. If either partner pays, both have Plus.
Plus adds question packs, This or That, Bible Duel and Love Dice, the full lamb wardrobe, and the "Our story" keepsake.

- `supabase/functions/billing`: starts a Paystack checkout, confirms the payment when the person returns,
  opens Paystack's page to manage or cancel, and cancels before an account is deleted. It creates the two
  Paystack plans itself the first time ("Mulanga Plus Monthly" and "Mulanga Plus Yearly", in ZAR).
- `supabase/functions/paystack-webhook`: Paystack's events (payments, renewals, cancellations, failed payments).
  Every event must carry a valid Paystack signature.
- The database (`subscriptions`, `plus_status()`) decides who has Plus, and refuses Plus-only shared things
  to couples without it.

To switch it on:
1. In Paystack: Settings > API Keys & Webhooks. Set the webhook URL to
   `https://<project-ref>.supabase.co/functions/v1/paystack-webhook`.
2. Store your secret key as a Supabase secret (never in the app):
   `npx supabase secrets set --remote=<project-ref> PAYSTACK_SECRET_KEY=sk_test_...`
3. Deploy: `npx supabase functions deploy billing --remote=<project-ref> --no-verify-jwt --use-api`
   and the same for `paystack-webhook`.
Start with the test key (`sk_test_`); switch to the live key (`sk_live_`) once a test payment works end to end.

## Design
"Sanctuary": parchment and candlelight (or a night chapel in dark mode), glass panes, gold leaf and drifting
stained-glass light. The main navigation is a **threefold cord** (`js/nav.js`): three braided strands that
tighten into a knot around the page you are on. Fonts: Cormorant Garamond and Manrope (SIL OFL, `fonts/`).

## Security
- Every table has row level security; visitors who are not signed in reach nothing.
- Privileged database functions live in a `private` schema the API does not expose; the public functions are thin wrappers.
- Live updates use private Realtime channels (`couple:<id>`) that only the two partners can join, and only the database can send on.
- Invite codes: 40-bit random, expire after 14 days, at most 10 join attempts per person per hour.
- Notifications: each change notifies once, at most 60 an hour per person, only to real push services, never quoting notes.
- Limits: 16 KB per shared item, 5,000 shared items per couple, 256 KB per personal record, 10 MB images only for photos.
- `vercel.json` sets a strict Content Security Policy and other security headers. Libraries and fonts are served from the app itself;
  only the optional clothing cut-out loads code from jsDelivr and a model from Hugging Face.
- Passwords: at least 8 characters with letters and numbers (`supabase/config.toml`, applied with `npx supabase config push`).

Still to decide before launch: turn on email confirmation (needs your own SMTP sender first) and
consider leaked-password protection (a paid Supabase feature).

## 4. Install on a phone
- iPhone (Safari): Share > Add to Home Screen.
- Android (Chrome): tap **Install** in the app.

## Before other women use it
- Set up your own email sender (Authentication > SMTP). Supabase's built-in sender is only for testing.
- Publish a privacy policy. The app stores personal photos; in South Africa, POPIA applies.
- Check the licence of the clothing model (`Xenova/segformer_b2_clothes`) before charging money.
- Check your Supabase plan: free projects have storage limits and pause when unused.

## Updating
Change the files, bump `CACHE` in `sw.js`, and deploy again.
