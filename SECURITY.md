# Security

* Never commit `.env` files, API keys, service-account JSON or database files. `.gitignore` blocks the common ones.
* Secrets are read from environment variables only. The browser only receives the public Firebase web config.
* Authentication: Firebase ID tokens are verified server-side against Google's public keys
  (signature, issuer, audience, expiry). No Firebase service account is used or required.
  Limitation: token revocation and disabled-user checks require Admin credentials and are not performed;
  a token stays valid until it expires (at most 1 hour).
* The Python ML service only accepts requests that carry the `X-ML-Service-Token` shared secret.
* Report vulnerabilities privately through GitHub Security Advisories on this repository.
