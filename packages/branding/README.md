# @getloom/branding

Brand tokens and theme CSS shared by Loom apps. ESM, with TypeScript types.

```sh
npm install @getloom/branding
```

## Usage

A Loom hub serves its brand at `/branding/brand.json`. Fetch it, validate it with `parseBrand`, and render the CSS:

```ts
import { parseBrand, renderThemeCss } from '@getloom/branding';

const response = await fetch('https://hub.example.com/branding/brand.json');
const brand = response.ok ? parseBrand(await response.json()) : null;

// null means "use your defaults".
const css = brand ? renderThemeCss(brand) : '';
```

`fetch` and `response.json()` can throw, so catch errors and fall back to your defaults too.

The format of `brand.json` is described in [docs/branding.md](https://github.com/getloom/loom-hub/blob/main/docs/branding.md#brandjson-schema-version-1).

## Theme CSS

`renderThemeCss` sets the variables used by Tailwind, layerstack and svelte-ux (`--color-primary`, `--color-primary-content`, `--color-secondary`, `--font-sans`), for light and dark mode. It does not render `bgLight` or `bgDark`.

Only pass it validated documents, from `parseBrand` or built with `validateBrandTokens` and `deriveBrand`. Values are not escaped.

## Versioning

New tokens are added without a `schemaVersion` bump. `validateBrandTokens` rejects unknown keys, so use `parseBrand` for remote documents: it drops the keys it doesn't know.

## Releasing

1. Bump the version: `npm version <level> -w @getloom/branding`.
2. Commit and merge.
3. Tag the merged commit `branding-v<version>` and push the tag. CI publishes it.
