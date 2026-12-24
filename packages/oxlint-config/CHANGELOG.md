# @jarsec/oxlint-config

## 2.1.4

### Patch Changes

- d3a9575: Move the package from the `jsec/code-quality-tools` repository to `jsec/packages`.

## 2.1.3

### Patch Changes

- e48f20d: fix(deps): update dependency oxfmt to v0.82.0
- 4c15d1e: chore(deps): update dependency oxlint to v1.97.0

## 2.1.2

### Patch Changes

- 88caa39: fix(deps): update dependency oxfmt to v0.80.0
- c95d091: chore(deps): update oxlint

## 2.1.1

### Patch Changes

- c5429f0: chore(deps): update dependency oxfmt to v0.78.0

## 2.1.0

### Minor Changes

- 2718fe5: Put operators at the end of wrapped lines

## 2.0.0

### Major Changes

- 78b2283: Ship configs as JS modules: `./lint`, `./lint/react`, `./fmt`
- 5642efc: Remove perfectionist and TanStack JS plugins, use only native oxlint rules
- d753548: Move node rules to `./lint/node` and run vitest rules only on test files
- 78b2283: Move oxlint and oxfmt to peer dependencies
- 5642efc: Turn on type-aware linting and add `oxlint-tsgolint` as a peer dependency

### Minor Changes

- 44e191c: Keep relative type imports with relative imports and indent JSON and YAML with 2 spaces
- 78b2283: Put operators at the start of wrapped lines
- 78b2283: Add missing core and unicorn rules from eslint-config, set correctness rules to error
- 78b2283: Add react config
- 5642efc: Rebuild the rule list from a review of every native rule
- 44e191c: Allow TanStack Router route files, redirects and not-found errors in the react config

### Patch Changes

- d753548: Add type declarations for each export

## 1.1.3

### Patch Changes

- 1745598: fix(deps): update dependency oxfmt to ^0.73.0

## 1.1.2

### Patch Changes

- 0d748af: fix(deps): update dependency oxfmt to ^0.65.0
- 55c687c: fix(deps): update dependency oxfmt to ^0.72.0
- 5d1e855: fix(deps): update dependency oxfmt to ^0.70.0

## 1.1.1

### Patch Changes

- 4ce7ad5: fix(deps): update dependency oxfmt to ^0.62.0
- d4815eb: fix(deps): update oxlint
- e4d580b: fix(deps): update dependency oxfmt to ^0.60.0

## 1.1.0

### Minor Changes

- 5ccdc6c: add various unicorn and correctness rules
- 35744b1: add no-undef, no-uesless-assignment, and no-return-in-finally

### Patch Changes

- caf9734: fix(deps): update dependency oxfmt to ^0.58.0
- 6a31cc2: fix(deps): update oxlint

## 1.0.3

### Patch Changes

- 65a749f: fix(deps): update dependency oxfmt to ^0.56.0

## 1.0.2

### Patch Changes

- 739912f: fix(deps): update dependency oxfmt to ^0.51.0

## 1.0.1

### Patch Changes

- 2bc0643: fix(deps): update dependency oxfmt to ^0.48.0

## 1.0.0

### Major Changes

- 985dd8e: Finalize oxlint config.
  - Update to latest oxlint
  - Update to latest oxlint-tsgolint
  - Map eslint config to oxlint config.

### Patch Changes

- 4d535a5: fix(deps): update dependency oxfmt to ^0.43.0
- 483679c: fix(deps): update dependency oxfmt to ^0.42.0
- 8b80827: fix(deps): update dependency oxlint-tsgolint to ^0.17.0
- d62c73d: fix(deps): update dependency oxlint-tsgolint to ^0.20.0
- 12eed3d: fix(deps): update dependency oxlint-tsgolint to ^0.16.0
- c348d6a: fix(deps): update dependency oxfmt to ^0.45.0

## 0.2.0

### Minor Changes

- 10940ed: Add oxlint configuration
- 63dcd13: Simplify base config file

## 0.1.2

### Patch Changes

- 440b396: fix(deps): update dependency oxlint-tsgolint to ^0.14.2
- 6abc99b: fix(deps): update dependency oxlint to ^1.49.0

## 0.1.1

### Patch Changes

- 056fa14: fix(deps): update dependency oxlint-tsgolint to ^0.14.0

## 0.1.0

### Minor Changes

- e094c2a: Add oxlint config (migrated from eslint-config base)
- 398fe4b: Add oxlint and oxlint-tsgolint as dependencies

### Patch Changes

- 884f2ea: Update package exports and remove placeholder configuration
