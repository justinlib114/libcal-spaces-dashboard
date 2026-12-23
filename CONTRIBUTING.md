# Contributing to the development preview

Use a development branch and synthetic fixtures only. Preserve the fresh LibCal
reservation reads; do not introduce snapshot caching or alter booking-update
precedence without regression tests and live staging verification.

```sh
npm ci
npm test
```

Add tests for behavior changes. Check configuration, privacy, module flags and
authorization. Never commit .env, real patron records, screenshots containing
identifiers, personalized tablet configurations or deployment secrets.
Public contribution and licensing policy will be finalized before publication.
