# Contributing to LibCal Spaces Dashboard

Use a development branch and synthetic fixtures only. Preserve the fresh LibCal
reservation reads; do not introduce snapshot caching or alter booking-update
precedence without regression tests and live staging verification.

```sh
npm ci
npm run build:setup
npm test
```

The standalone `setup/index.html` is generated from `setup/src/`, `config.js`
and the integration templates. Rebuild it after editing those files and commit
the generated HTML with its source. It includes a script hash enforced by CSP.
CI rejects a stale installer.

Add tests for behavior changes. Check configuration, privacy, module flags and
authorization. Never commit .env, real patron records, screenshots containing
identifiers, personalized tablet configurations or deployment secrets.
## Submitting contributions

Contributions are welcome and are subject to the project's [MIT License](LICENSE).
Please submit changes in a separate branch and open a pull request describing the
change, its purpose, and relevant tests. Keep changes focused, respect existing
third-party license and attribution notices, and document any new configuration or
integration requirements.

For security vulnerabilities, follow [SECURITY.md](SECURITY.md) rather than opening
a public issue.
