# Capital City Digital — weekly client reports

A co-branded weekly email per client: **leads** (estimate-form submissions + tap-to-call),
**traffic** (visitors, visits, channels, sources, top pages), and **engagement** (GA4 engaged
visits, visit length, estimate starts → finishes, plus Clarity scroll depth, active time,
rage and dead clicks). Each Monday morning Sol gets a review copy. One button sends it to the client.

## How it runs (Netlify, its own small site)

| Function | When | What it does |
|---|---|---|
| `clarity-snapshot` | daily 05:10 UTC | Saves the last 24h of Clarity per client to Netlify Blobs. Clarity's API only looks back 3 days, so a missed day is gone for good. The report shows "x of 7 days captured". |
| `weekly-report` | Mon 12:40 UTC (6:40am CT) | Pulls last Mon–Sun (client time zone) from GA4 + Netlify Forms + saved Clarity days, saves the client version, and emails Sol a `[Review]` copy. If anything fails, it emails Sol `[Report failed]`. |
| `approve` | from the email link | GET shows the exact client version with a Send button. POST sends it to the client (BCC Sol) and marks it sent. It won't send the same week twice. A link scanner opening the URL can't trigger a send. |
| `run-now` | manual | `/.netlify/functions/run-now?key=ADMIN_KEY&job=report` (or `job=clarity`) for testing. |

**Lead count = estimate-form submissions (exact) + `phone_click` taps (intent, not connected calls).**
This matches the commission basis. GA4's `generate_lead` is fetched but not counted, because ad blockers hide some of it.

## One-time setup

1. **Google service account** (Google Cloud → IAM → Service accounts → create → Keys → JSON).
   Enable the *Google Analytics Data API* on that project. In each client's GA4 property:
   Admin → Property access management → add the service account email as **Viewer**.
   Copy the **numeric property ID** (Admin → Property details) into `clients.json`.
   Service account (created 2026-12-12): `ccd-reports@ccd-client-reports.iam.gserviceaccount.com`
   (Cloud project `ccd-client-reports`, org bettercallcrosol.com; key creation allowed by a
   project-level override of `iam.disableServiceAccountKeyCreation`).
   **If GA4's Add users screen says "This email doesn't match a Google Account"** (it rejects
   service accounts), add it through the API instead: open the API Explorer for
   `properties.accessBindings.create`, parent `properties/<id>`, body
   `{"user":"ccd-reports@ccd-client-reports.iam.gserviceaccount.com","roles":["predefinedRoles/viewer"]}`,
   Execute → 200. TruPro (property 560798878) was added this way on 2026-12-12.
2. **GA4 custom dimension** (optional, for "phone taps by button"): Admin → Custom definitions →
   Create → Event scope, parameter `location`, name `location`. It only fills in from that day on.
3. **Clarity token**: Clarity → TruPro project → Settings → Data Export → Generate new API token.
4. **Netlify token + site ID**: User settings → Applications → Personal access token.
   The site ID is under the TruPro site's Site configuration → General.
5. **Resend**: capitalcitydigital.com is already verified. Use the existing API key or make a new one.
6. **Env vars** on the reports site. Functions get **4 KB of env vars in total**, so keep these scoped to Functions:

   | Var | Value |
   |---|---|
   | `GA4_CLIENT_EMAIL` | service account email |
   | `GA4_PRIVATE_KEY` | `private_key` from the JSON (with the `\n`s) |
   | `CLARITY_TOKEN_TRUPRO` | Clarity token |
   | `NETLIFY_API_TOKEN` | personal access token |
   | `RESEND_API_KEY` | Resend key |
   | `REPORT_FROM` | `Sol at Capital City Digital <reports@capitalcitydigital.com>` |
   | `REPORT_REPLY_TO` | `sol@capitalcitydigital.com` |
   | `REPORT_SIGNING_SECRET` | any long random string |
   | `ADMIN_KEY` | any long random string |

7. Deploy (connect this repo to a new Netlify site), then hit `run-now?job=clarity` once to check the Clarity token.

## Adding a client
Add an entry to `clients/clients.json` (GA4 property ID, Clarity project + token env name,
Netlify site ID + form name, recipients, logo, brand colour), add its `CLARITY_TOKEN_<ID>`,
and grant the service account Viewer on its GA4 property. Past about 3 clients, the Clarity
tokens will push the 4 KB env limit. Move them into a Blobs "secrets" store at that point.

## Local
`npm test` checks the week boundaries and the Clarity parsing.
`npm run sample` renders `out/sample-client.html` and `out/sample-review.html` with made-up numbers.
