# v181-dev
- Show the current user's linked Google identity email(s) only inside the account dialog, retrieved from existing authenticated getUser() response. Use textContent, no additional persistence, telemetry, or DB access. Missing email is explicitly reported; non-Google emails are excluded.
- Two JS syntax checks and 7 mocked identity extraction assertions passed. Live browser/OAuth display and Cloudflare deployment not verified. Production unchanged.
