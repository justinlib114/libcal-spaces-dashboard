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

Bug reports, suggestions and community feedback are welcome. Please use
synthetic data and avoid private institutional information.

The project uses the [Library Community License](LICENSE) for newly
licensed material, with separate commercial licensing. Maintainers
welcome code proposals but must obtain the necessary written contributor
permissions before merging third-party copyrightable contributions
that are intended for the community and commercial licensing model.

Please submit proposed changes in a separate branch and open a pull request
describing the change, its purpose, and relevant tests. Keep changes focused,
respect existing third-party licenses and attribution notices, and document
new configuration or integration requirements.

### Contribution rights

Before merging copyrightable external contributions under the
community and commercial licensing model, maintainers must confirm that the contributor has authority to
contribute the material and obtain any written permissions required to
distribute the contribution under both the community license and separate
commercial licenses. A contributor agreement or other written permission
must be approved by the authorized copyright holder. Opening a pull request
alone is not treated as consent to commercial relicensing or an assignment
of copyright under this policy.

Existing MIT-licensed contributions and third-party materials retain
their applicable license rights. Do not submit code that you lack
permission to share.

For security vulnerabilities, follow [SECURITY.md](SECURITY.md) rather than opening
a public issue.
