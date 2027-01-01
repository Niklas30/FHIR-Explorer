# Dependency maintenance

Runtime and build dependencies were refreshed on 2026-11-18. Dependabot checks
npm packages and GitHub Actions weekly, grouping compatible npm updates.

- Node.js 22.12 or newer is required; Node types follow the CI runtime (22).
- ESLint remains on 9 because eslint-plugin-react does not support ESLint 10 yet.
- TypeScript remains on 5 because the installed lint toolchain excludes TypeScript 7.
- The minimatch override applies only to affected versions (7 through 11.0.0).
  It addresses GHSA-g3hv-75wg-m249 in tooling that still requests minimatch 10;
  older, unaffected minimatch 3 consumers keep their compatible API.

## Audit

Run `npm audit --omit=dev` for production dependencies and `npm audit` to
include build, test, and lint tooling. Keep compatible transitive fixes in the
lockfile and run the quality gates in [CONTRIBUTING.md](CONTRIBUTING.md)
after dependency changes.
