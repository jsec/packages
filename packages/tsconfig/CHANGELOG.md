# @jarsec/tsconfig

## 5.0.1

### Patch Changes

- d3a9575: Move the package from the `jsec/code-quality-tools` repository to `jsec/packages`.

## 5.0.0

### Major Changes

- fd8557c: Update the configurations for TypeScript 6 and 7
  
  - Allow TypeScript 7 as a peer dependency
  - Raise `target` and `lib` from ES2022 to ES2025, which needs Node 24 or later
  - Set `types` to `["node"]` in the Node configurations, which now need `@types/node`
  - Write output to `dist` in the project folder instead of the installed package's folder
  - Set `rootDir` to the project folder, so `src/index.ts` compiles to `dist/src/index.js`
  - Remove options that TypeScript 6 and later already set or ignore

## 4.0.0

### Major Changes

- 057c130: Update to TypeScript 6.0

## 3.0.1

### Patch Changes

- 5aa623c: Remove erroneous tsconfig file

## 3.0.0

### Major Changes

- 3737a97: Add additional configurations based on runtime and compilation context

## 2.1.0

### Minor Changes

- d295267: Update tsconfig based on total typescript cheatsheet

## 2.0.0

### Major Changes

- 793b31e: Update tsconfig to reflect new ESM-only approach

## 1.1.0

### Minor Changes

- 98cfc96: Rebase tsconfig on tsconfig/bases/node-lts

## 1.0.0

### Major Changes

- 79473ff: Initial package build
