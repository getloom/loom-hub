# Branding

## Uploading a logo and favicon

A `founder`/`leader` can use the "Branding" section of `/admin` to upload, preview and reset a custom logo and favicon. Choosing a file uploads it and replaces any previous one. "Reset" deletes the custom file and restores the default.

| Asset   | Format   | Maximum size | Stored as     |
| ------- | -------- | ------------ | ------------- |
| Logo    | PNG only | 1 MB         | `logo.png`    |
| Favicon | ICO only | 256 KB       | `favicon.ico` |

The format is checked from the file's leading bytes, not its name. Images are not converted or resized, and the uploaded filename is ignored.

The logo (custom or default) appears next to the brand name (or "Loom-Hub" when no brand is set) in the top bar and above the headings on `/signin` and `/register`. Browsers cache favicons heavily, so a changed favicon may need a hard reload to show.

## Brand tokens

The "Brand" card at the top of the "Branding" section of `/admin` edits the brand's name, colors and texts. Each color has a color picker and a hex field; optional colors have a "Clear" button. Errors show under each field as you type, and the preview shows the light, dark and accent colors with the text color the hub will use on them.

"Save brand" validates the form and writes the `branding:*` settings (see below). "Reset brand" asks for confirmation, then restores the default colors and name ("Loom-Hub", purple/orange); other apps that read the brand pick up the defaults.

| Field                     | Token           | Required | Format                                                  | Limit     | Used by            |
| ------------------------- | --------------- | -------- | ------------------------------------------------------- | --------- | ------------------ |
| Name                      | `name`          | Yes      | Text                                                    | 64 chars  | Hub and other apps |
| Primary color             | `primary`       | Yes      | Hex `#rrggbb`                                           |           | Hub and other apps |
| Primary color (dark mode) | `primaryDark`   | No       | Hex `#rrggbb`; defaults to the primary color            |           | Hub and other apps |
| Accent color              | `accent`        | No       | Hex `#rrggbb`                                           |           | Hub and other apps |
| Background (light)        | `bgLight`       | No       | Hex `#rrggbb`                                           |           | Other apps only    |
| Background (dark)         | `bgDark`        | No       | Hex `#rrggbb`                                           |           | Other apps only    |
| Font stack                | `fontStack`     | No       | CSS font-family list: letters, digits, spaces, `,'"._-` | 200 chars | Hub and other apps |
| Login message             | `loginMessage`  | No       | Text; may contain line breaks                           | 500 chars | Other apps only    |
| SSO button label          | `ssoLabel`      | No       | Text                                                    | 32 chars  | Other apps only    |
| Email sender name         | `emailFromName` | No       | Text; no line breaks                                    | 64 chars  | Other apps only    |

Values are trimmed, and an empty value means "not set". Colors are stored lowercase. Control characters are rejected everywhere except line breaks in the login message.

In the hub, a saved brand:

- recolors the top bar, buttons and other `primary`/`secondary` elements, in light and dark mode;
- sets the body font when a font stack is given;
- replaces "Hub" in the tab title (`Admin · <name>`), and "Loom-Hub" in the top bar text and in the logo's alt text on `/signin` and `/register`.

The changes apply on the next page load, with no rebuild or restart.

## Configuration

- `BRANDING_UPLOAD_PATH`: the directory the files are written into. Defaults to `/var/www/html/branding`. The directory holds only the logo and favicon. Brand tokens are stored in the database (`settings` table, keys `branding:<token>`). It must be on a mounted volume, otherwise the files are lost when the container is recreated.
- `BODY_SIZE_LIMIT`: adapter-node defaults this to `512K`, which is below the 1 MB logo cap. Raise it (e.g. `BODY_SIZE_LIMIT="50M"`) to allow logos up to the cap.

## Contract for other consumers

The filenames and URLs below are stable. All URLs are public, with no sign-in needed.

JavaScript and TypeScript consumers should use the [`@getloom/branding`](../packages/branding/README.md) package to parse `brand.json` and render theme CSS.

| Consumer location | Logo                                     | Favicon                                     | Brand tokens                               |
| ----------------- | ---------------------------------------- | ------------------------------------------- | ------------------------------------------ |
| Over HTTPS        | `https://hub.<domain>/branding/logo.png` | `https://hub.<domain>/branding/favicon.ico` | `https://hub.<domain>/branding/brand.json` |
| Hub droplet host  | `/mnt/loom/core/www/branding/logo.png`   | `/mnt/loom/core/www/branding/favicon.ico`   | n/a (use the HTTPS URL)                    |
| nginx container   | `/srv/www/branding/logo.png`             | `/srv/www/branding/favicon.ico`             | n/a (use the HTTPS URL)                    |

Brand tokens are not on disk: consumers on the droplet host or in the nginx container must fetch `https://hub.<domain>/branding/brand.json`. The brand always exists (defaults are seeded at boot), so `brand.json` never returns 404.

Consumers must handle a missing custom logo or favicon:

- On disk, the file does not exist (ENOENT).
- Over HTTPS, the logo and favicon URLs return the default image directly (200). The content types are the same as for uploaded files (`image/png` and `image/x-icon`).

Over HTTPS, responses carry an `ETag` and `Cache-Control: no-cache`, so clients revalidate on each use. A matching `If-None-Match` gets a 304.

### brand.json (schema version 1)

```json
{
	"schemaVersion": 1,
	"updatedAt": "2026-12-03T21:00:00.000Z",
	"tokens": {
		"name": "Quiche Pizza",
		"primary": "#8200db",
		"primaryDark": null,
		"accent": "#ff6900",
		"bgLight": null,
		"bgDark": null,
		"fontStack": null,
		"loginMessage": null,
		"ssoLabel": "Loom",
		"emailFromName": null
	},
	"derived": {
		"primaryDark": "#8200db",
		"primaryRgb": "130 0 219",
		"primaryDarkRgb": "130 0 219",
		"primaryShades": {
			"dark": "#6f00ba",
			"darker": "#5b0099",
			"darkest": "#480078"
		},
		"primaryContent": "#ffffff",
		"primaryDarkContent": "#ffffff",
		"accentContent": "#000000"
	}
}
```

- `schemaVersion` is `1`. A breaking change will bump it; consumers must check it and ignore versions they don't know. Adding a token is not a breaking change, so consumers must ignore keys they don't know.
- `updatedAt` is when the brand was last saved (or first seeded at boot), in ISO 8601.
- Every key under `tokens` is always present. A token that isn't set is `null`, so a shell adapter can use `jq -r '.tokens.loginMessage // empty'`.
- `derived` is computed by the hub from the tokens, and is recomputed every time the file is served, so consumers never need to compute it themselves:
  - `primaryDark`: `tokens.primaryDark`, or `tokens.primary` when that is not set.
  - `primaryRgb`, `primaryDarkRgb`: the same colors as space-separated `r g b`, for `rgb(var(--x))` styles.
  - `primaryShades`: the primary color mixed 15%, 30% and 45% toward black.
  - `primaryContent`, `primaryDarkContent`, `accentContent`: `#ffffff` or `#000000`, whichever has more WCAG contrast on that color. `accentContent` is `null` when there is no accent.
  - Apart from `accentContent`, no derived value is ever `null`.
- The logo and favicon are not listed in the file; use their URLs above.
- Over HTTPS, `brand.json` is served as `application/json` with `Access-Control-Allow-Origin: *`, so pages on other subdomains can fetch it from the browser.
- On disk, the file is written atomically (temp file and rename) with mode 0644. It is only ever produced by the `/admin` form; there is no upload.

### theme.css

`https://hub.<domain>/branding/theme.css` is CSS generated from `brand.json` on each request. It is not stored on disk. It sets the Tailwind/layerstack variables that the hub and the loom widgets use (`--color-primary`, `--color-primary-content`, `--color-secondary`, `--font-sans`), for light mode, for dark mode via `prefers-color-scheme` before the page hydrates, and for `<html class="dark">` once svelte-ux has applied it. Its selectors are more specific than the compiled theme's, so it can be linked in any order. It always exists, and uses the same `ETag` as `brand.json`. Other apps should read `brand.json` rather than this file, whose variable names are specific to the hub.

### keycloak.css

`https://hub.<domain>/branding/keycloak.css` is CSS generated from `brand.json` on each request; it is not stored on disk. It behaves like `theme.css`: public, the same `ETag` as `brand.json`, `Cache-Control: no-cache`, and 304 on a matching `If-None-Match`. It has no CORS header, which `<link>` and `@import` don't need.

It targets the **Keycloak 26.8 `keycloak.v2` login theme** only: it sets PatternFly 5 (`--pf-v5-*`) and `--keycloak-*` variables and a few `keycloak.v2` selectors. Other Keycloak versions, the `keycloak` (v1) login theme, the account console and the admin console are not covered.

It sets:

- the primary color, in light and dark mode, for buttons, links, the active color and the card's top border; dark mode uses `primaryDark`;
- the primary button's text color, using the contrast color on the primary color, including on hover, focus and active;
- the text and heading fonts, when `fontStack` is set;
- the logo in `div.kc-logo-text`, from `/branding/logo.png` on the hub;
- when `bgLight` or `bgDark` is set, a solid page background in that mode only, replacing Keycloak's background image, with the header text color switched to contrast with it.

The accent color, `name`, `loginMessage`, `ssoLabel` and `emailFromName` are not used.

To use it, create a login theme with `parent=keycloak.v2` and add a CSS file to it, listed in the theme's `styles=` (for example `styles=css/styles.css css/hub.css`). The file starts with:

```css
@import url('https://hub.<domain>/branding/keycloak.css');
```

`theme.properties` cannot reference an absolute URL, so the `@import` must live in a local CSS file. The selectors are more specific than Keycloak's and PatternFly's, so the order of the stylesheets does not matter.

- The logo shows only when the realm's `displayNameHtml` contains `<div class="kc-logo-text"><span>…</span></div>`. With no uploaded logo, the default logo is shown. The logo URL is resolved against the hub, because it is declared in the hub stylesheet, so the image loads from the hub even when the stylesheet is imported.
- Dark mode follows the `pf-v5-theme-dark` class, which Keycloak's own script puts on `<html>` from `prefers-color-scheme`. There is no media-query fallback.

### mediawiki.css

`https://hub.<domain>/branding/mediawiki.css` is CSS generated from `brand.json` on each request; it is not stored on disk. It behaves like `keycloak.css`: public, the same `ETag` as `brand.json`, `Cache-Control: no-cache`, and 304 on a matching `If-None-Match`. It has no CORS header, which `<link>` and `@import` don't need.

It targets **MediaWiki 1.46 with Vector (legacy and 2022)** only, through Codex design tokens v2.5.1. Other skins (Timeless, MonoBook, MinervaNeue) and other MediaWiki versions are not covered.

It sets:

- the primary color, in light and dark mode, as the Codex "progressive" color (text, background, border and focus outline), which also recolors links; dark mode uses `primaryDark`;
- the primary button's text color, using the contrast color on the primary color;
- the body and heading fonts, when `fontStack` is set.

The accent color, `bgLight`, `bgDark`, the logo and favicon (MediaWiki uses `$wgLogos` and `$wgFavicon`), `name`, `loginMessage`, `ssoLabel` and `emailFromName` are not used.

Dark mode follows the `skin-theme-clientpref-night` class (forced dark) and, under `skin-theme-clientpref-os`, `prefers-color-scheme: dark`. The selectors are more specific than Codex's, so the order of the stylesheets does not matter.

Loading the stylesheet is the wiki's responsibility, for example with an `addLink` hook in `LocalSettings.php`, or an `@import` in `MediaWiki:Common.css`:

```css
@import url('https://hub.<domain>/branding/mediawiki.css');
```

### nodebb.css

`https://hub.<domain>/branding/nodebb.css` is CSS generated from `brand.json` on each request; it is not stored on disk. It behaves like `mediawiki.css`: public, the same `ETag` as `brand.json`, `Cache-Control: no-cache`, and 304 on a matching `If-None-Match`. It has no CORS header, which `<link>` doesn't need.

It targets **NodeBB 4.15 with the default Harmony theme (3.2.3, Bootstrap 5.3.8)** only. Other themes and other NodeBB versions are not covered.

It sets:

- the primary color as Bootstrap's primary and link variables, and for `.btn-primary`, `.btn-outline-primary`, active nav pills and focused form inputs;
- `primaryDark` for the same elements on the dark skins (cyborg, darkly, quartz, slate, solar, superhero, vapor);
- the primary button's text color, using the contrast color on the primary color;
- the body and heading fonts, when `fontStack` is set.

The accent color, `bgLight`, `bgDark`, the logo and favicon (NodeBB uses `brand:logo` and `brand:favicon`), `name`, `loginMessage`, `ssoLabel` and `emailFromName` are not used.

Dark mode follows the `skin-<name>` class on `<body>`, not `prefers-color-scheme`, so a light skin stays light when the OS prefers dark. The selectors are more specific than Bootstrap's, so the order of the stylesheets does not matter.

Loading the stylesheet is the forum's responsibility, for example in the ACP Custom Header (`customHTML`, enabled with `useCustomHTML`):

```html
<link rel="stylesheet" href="https://hub.<domain>/branding/nodebb.css" />
```

ACP Custom CSS is compiled as SCSS and inlined, so `@import url()` there is less suitable.

### Production deployment notes

- The host and nginx paths assume hub mounts `/mnt/loom/core/www` at `/var/www/html`. Hubs initialized with the older `/var/www:/var/www/html` mount keep the files under `/var/www/branding` on the host instead, off the block volume, and the nginx path does not apply.
- nginx can read the files but does not serve them publicly today.
- The core volume is not in droplet backups and is deleted by `destroyHub`.
- `brand.json` is no longer written to this directory. External consumers on the droplet host or nginx container must be switched to the HTTPS URL before deploying this change.
