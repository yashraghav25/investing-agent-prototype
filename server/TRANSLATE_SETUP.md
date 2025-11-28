Google Translate API setup and integration

This file explains how to obtain Google Cloud Translation API credentials and where to place them for the project.

1) Enable the Cloud Translation API and create an API key

- Go to https://console.cloud.google.com/
- Select or create a Google Cloud project.
- From the navigation menu, go to "APIs & Services" -> "Library".
- Search for "Cloud Translation API" and click it, then click "Enable".
- After enabling, go to "APIs & Services" -> "Credentials".
- Click "Create credentials" -> "API key". Copy the generated API key.

2) Restrict the key (recommended)

- In the Credentials list, click the created API key.
- Under "API restrictions", restrict to "Cloud Translation API".
- Optionally, under "Application restrictions", restrict by IP or HTTP referrers.

3) Add the API key to the project

- Create or edit the `.env` file at the project root (same folder as `docker-compose.yml`).
- Add the following line (replace with your key):

  GOOGLE_TRANSLATE_API_KEY=YOUR_GENERATED_KEY_HERE

- Restart the server (if running): `npm start` inside `server/` or restart your dev process.

4) Notes about usage in this repo

- The server utility is at `server/utils/translator.js` and looks for `process.env.GOOGLE_TRANSLATE_API_KEY`.
- If the key is absent, the translator will skip translation and the app will behave as before (English only). This makes it safe to merge without credentials.
- The translator uses the Google Cloud Translation HTTP REST v2 endpoint. If you prefer the newer client libraries or v3 features (Glossary, Batch), you can switch later.

5) Billing

- The Translation API is a paid Google Cloud service. See pricing at https://cloud.google.com/translate/pricing. Use the free credits or billing alerts if you are experimenting.

6) Troubleshooting

- 403 or "Daily Limit Exceeded": Ensure billing is enabled and the API is enabled for your project.
- "API key not valid": Confirm you copied the key correctly and that it's enabled for Translation API.

If you'd like, I can also implement support for the Translation v3 client library (service account JSON) instead of an API key. That requires a service account JSON key file and slightly different code. Let me know your preference.
