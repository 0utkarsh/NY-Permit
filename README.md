# Picnic journey permit: citizen website (pilot)

Citizens of the pilot district apply for a permit for a group picnic trip by road. Officials
decide applications in a separate console. This is a pilot, not an official government website.

React, TypeScript, Vite and Tailwind. It talks to the permit public API under `/ui/permit` on
its own origin. The optional map on the trip step also loads OpenStreetMap tiles and searches with
Photon (see Privacy).

## Run

Needs Node 22.12 or later, and the backend running locally.

```sh
npm install
cp .env.example .env.local
npm run dev        # http://localhost:5173, /ui proxied to the backend
```

| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript checks |
| `npm run lint` | ESLint, including accessibility rules; any warning fails |
| `npm test` | Node's built-in test runner on the logic in `tests/` |
| `npm run build` | Type check, then production build into `dist/` |
| `npm run preview` | Serve `dist/` locally with the same `/ui` proxy |

## Permit rules in the form

The server decides. The form also warns early, next to the field, using `GET /ui/permit/limits`:
the earliest date and moment of departure, the latest return for the chosen date, driving-time
bounds, the challan count, the excluded vehicle types and whether the crew takes seats. None of
these values is written into this code, and sunset is never worked out here. If the limits cannot
be loaded, the form says so and leaves those checks to the server. On a saved draft it also shows
the server's `ruleFailures` on the step that can fix them.

A district rule's failure comes with its code and conditions but no message. `src/domain/ruleText.ts`
puts it into words, with every number read from the conditions, and has a plain sentence for a rule it
does not know.

A rejected application can be edited and submitted again while the server says it is `editable`
(`src/domain/changes.ts`). It stays rejected until it is submitted. Its travel date can only stay or
move later, with no notice period. The server would save a departure that has passed, or a date too
far ahead that could not then be moved back, so the form refuses both itself.

A few checks need no threshold and are in `src/domain/checks.ts`: any unpaid challan, a return
too soon for the drive both ways, a disqualifying driver answer, and a document that runs out
before the travel date.

What each answer may contain is in `src/domain/validation.ts`: names in any script, registration,
licence and mobile number formats, lengths, number ranges, real dates and times, and answers that
must agree, such as the challan counts or the group leader among the passengers. The server's form
check applies the same rules, limits and messages, so change both together. Answers are normalised
before they are sent (spaces collapsed, format characters dropped, curly apostrophes made
straight, numbers upper-cased without separators, +91 or 0 removed from mobiles), and the form
shows what a registration or licence number is saved as. Errors show when a field is left or on
Continue, then follow each change until fixed. A field's own problem shows before a rule warning.

Every name is a first and a last name, both required, kept apart in the form and in the API, and put
together only to be shown (`src/domain/names.ts`). Each passenger and the handyman also has an age
and a gender, also required. A last name, age or gender is null only on applications from before it
was required, and has to be filled in before such a draft can be saved.

## Settings

| Name | Meaning |
|---|---|
| `VITE_MERCHANT_SHORT_ID` | Merchant sent with sign-in. Required. |
| `VITE_PERMIT_CITY` | Operating city sent with sign-in and shown on the sign-in page. Required. |
| `PERMIT_DEV_PROXY_TARGET` | Dev and preview only. Defaults to `http://localhost:8116`. |

`VITE_` settings are compiled into the public JavaScript at build time. They are not secrets, and
changing one needs a new build. The build stops if a required one is missing.

## What production needs

- **HTTPS only**, with HTTP redirected. Sign-in tokens, OTPs, personal details and photos pass
  over this connection.
- **A web-server proxy for the API on the same origin.** The API has no CORS support. This site
  calls only `/ui/permit/`, so expose only that, not the rest of the service's `/ui` APIs.
- **`X-Forwarded-For` set to the real client address, replacing whatever the client sent.** The
  backend limits sign-in OTPs by the *first* address in this header. A proxy that appends
  (`$proxy_add_x_forwarded_for`) lets a caller choose that value and escape the limit. With no
  header, the per-address limit is skipped. Behind another load balancer, first recover the real
  address (nginx: `real_ip`, trusting only that balancer).
- **A request body limit of at least 8 MB** on the proxy. A 5 MB photo is about 7 MB once
  base64 encoded, and nginx allows 1 MB by default.
- **A fallback to `index.html`** for page addresses such as `/applications/<id>`.
- **No logging of request or response bodies** or of the `x-permit-token` header.
- A backend that really sends SMS (the local fixed test OTP setting must be off).

An nginx outline:

```nginx
server {
  listen 443 ssl;
  # server_name and certificates here

  root /srv/picnic-web/dist;

  add_header Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data: https://tile.openstreetmap.org; connect-src 'self' https://photon.komoot.io; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" always;
  add_header Strict-Transport-Security "max-age=31536000" always;
  add_header X-Content-Type-Options "nosniff" always;

  location /ui/permit/ {
    proxy_pass http://permit-backend;                 # your backend upstream
    proxy_set_header X-Forwarded-For $remote_addr;    # replace, never append
    client_max_body_size 8m;
  }

  location / {
    try_files $uri /index.html;
  }
}
```

The Content-Security-Policy is for the production build. The Vite dev server needs inline scripts
and will not run under it.

## Privacy

- The only thing kept in browser storage is the session token, in `sessionStorage`. It is cleared on
  sign out and on any 401.
- Form data, OTPs and photos stay in memory. A reload or an ended session loses anything not yet
  saved to a draft; the site warns before unsaved input is left behind.
- Photos are redrawn in the browser before upload, which drops metadata such as GPS position.
- No analytics, third-party scripts or web fonts, and nothing is logged to the console.
- The map is optional and loads only when someone opens it. Its pictures come from
  `tile.openstreetmap.org` and place searches go to `photon.komoot.io`, so those services see the
  person's IP address and what they search for. Tile requests send this site's origin as the
  referrer, which OpenStreetMap requires; nothing else sends one. Only the pinned point
  (latitude and longitude) is saved with the draft.

## Logos

The header shows the Government of Assam seal at the left edge and the Transport Department at the
right edge. The files are in `src/assets/logos/`, named `assam-government` and `transport` (`.svg`,
`.png`, `.webp` or `.jpg`). The seal is
[Seal of Assam](https://commons.wikimedia.org/wiki/File:Seal_of_Assam.svg) from Wikimedia Commons, not
supplied by the government. The source of the transport logo is not recorded; confirm it with the
department.

## Before real use

- Agree the 48-hour decision time in `src/domain/review.ts` with the officials who decide.
- Get written permission to use both logos, replace them with files the government supplies, and agree whether the "not an official government
  website" line in `src/components/Layout.tsx` stays.

- **Replace the three consent texts** in `src/pages/SubmitPage.tsx` (undertaking, vehicle owner's
  self-certification, data consent). They are pilot drafts: the API supplies no wording.
- The wording of the "Before you start" list and of the early warnings is the site's own. Their
  numbers come from the server, but a new kind of rule needs new wording here.
- Confirm the licence class choices, and which classes cover each type of vehicle, with the
  licensing authority. The district settings on the server decide; the defaults in
  `src/domain/licence.ts` apply only when a server does not send them.
- The public OpenStreetMap tile servers and the public Photon server are for light use. Before
  real traffic, move to a tile and search service that allows it, and change the addresses in
  `src/pages/apply/PlaceMap.tsx`, `src/api/photon.ts` and the Content-Security-Policy.
- Print the pass on paper, on A4 and on US Letter if both are used, at 100% scale with the
  browser's headers and footers off. Check that the QR code measures 11 cm and scan it with the
  checkpoint device.
- Try photo upload on the phones citizens use, including an iPhone and a low-memory Android.
