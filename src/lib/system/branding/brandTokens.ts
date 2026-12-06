export const BRAND_SCHEMA_VERSION = 1;

export interface BrandTokens {
	name: string;
	primary: string; // #rrggbb, lowercase
	primaryDark: string | null;
	accent: string | null;
	bgLight: string | null;
	bgDark: string | null;
	fontStack: string | null;
	loginMessage: string | null;
	ssoLabel: string | null;
	emailFromName: string | null;
}

export type BrandTokenKey = keyof BrandTokens;

export interface BrandDerived {
	primaryDark: string;
	primaryRgb: string; // "r g b"
	primaryDarkRgb: string;
	primaryShades: { dark: string; darker: string; darkest: string };
	primaryContent: string; // #ffffff | #000000
	primaryDarkContent: string;
	accentContent: string | null;
}

export interface BrandDocument {
	schemaVersion: typeof BRAND_SCHEMA_VERSION;
	updatedAt: string; // ISO 8601
	tokens: BrandTokens;
	derived: BrandDerived;
}

type FieldKind = 'text' | 'multiline' | 'color';

export interface BrandFieldConfig {
	label: string;
	description: string;
	kind: FieldKind;
	required: boolean;
	maxLength?: number;
}

export const BRAND_FIELDS: Record<BrandTokenKey, BrandFieldConfig> = {
	name: {
		label: 'Name',
		description: 'Shown in page titles and app headers.',
		kind: 'text',
		required: true,
		maxLength: 64
	},
	primary: {
		label: 'Primary colour',
		description: 'Main brand colour. Shades are derived from it.',
		kind: 'color',
		required: true
	},
	primaryDark: {
		label: 'Primary colour (dark mode)',
		description: 'Optional. Defaults to the primary colour.',
		kind: 'color',
		required: false
	},
	accent: {
		label: 'Accent colour',
		description: 'Optional secondary colour.',
		kind: 'color',
		required: false
	},
	bgLight: {
		label: 'Background (light)',
		description: 'Optional. Used by other apps only.',
		kind: 'color',
		required: false
	},
	bgDark: {
		label: 'Background (dark)',
		description: 'Optional. Used by other apps only.',
		kind: 'color',
		required: false
	},
	fontStack: {
		label: 'Font stack',
		description: 'Optional CSS font-family list of system fonts, e.g. system-ui, sans-serif.',
		kind: 'text',
		required: false,
		maxLength: 200
	},
	loginMessage: {
		label: 'Login message',
		description: 'Optional. Shown on other apps’ login pages.',
		kind: 'multiline',
		required: false,
		maxLength: 500
	},
	ssoLabel: {
		label: 'SSO button label',
		description: 'Optional. Used by other apps’ OIDC buttons.',
		kind: 'text',
		required: false,
		maxLength: 32
	},
	emailFromName: {
		label: 'Email sender name',
		description: 'Optional. Used by other apps’ outgoing email.',
		kind: 'text',
		required: false,
		maxLength: 64
	}
};

export const BRAND_TOKEN_KEYS = Object.keys(BRAND_FIELDS) as BrandTokenKey[];

export const DEFAULT_BRAND_TOKENS: BrandTokens = {
	name: 'Loom-Hub',
	primary: '#8200db', // ≈ Tailwind v4 purple-700
	primaryDark: null,
	accent: '#ff6900', // ≈ Tailwind v4 orange-500
	bgLight: null,
	bgDark: null,
	fontStack: null,
	loginMessage: null,
	ssoLabel: null,
	emailFromName: null
};

export const BRAND_SETTING_PREFIX = 'branding:';

export function brandSettingKey(token: BrandTokenKey): string {
	return `${BRAND_SETTING_PREFIX}${token}`;
}

export function isBrandSettingKey(key: string): boolean {
	return key.startsWith(BRAND_SETTING_PREFIX);
}

/** Settings rows for a token set; null optional tokens become ''. */
export function brandTokensToSettings(tokens: BrandTokens): Record<string, string> {
	return Object.fromEntries(BRAND_TOKEN_KEYS.map((k) => [brandSettingKey(k), tokens[k] ?? '']));
}

export type BrandFieldErrors = Partial<Record<BrandTokenKey | '_form', string>>;

export type BrandValidation =
	| { ok: true; tokens: BrandTokens }
	| { ok: false; fields: BrandFieldErrors };

const HEX_COLOUR = /^#[0-9a-f]{6}$/i;
// Inserted into CSS: no ; { } < \ ( ) so the value cannot break out of the declaration.
const FONT_STACK = /^[A-Za-z0-9 ,'"._-]+$/;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_EXCEPT_LF = /[\u0000-\u0009\u000b-\u001f\u007f]/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
	const proto = Object.getPrototypeOf(value);
	return proto === Object.prototype || proto === null;
}

export function validateBrandTokens(input: unknown): BrandValidation {
	if (!isPlainObject(input)) {
		return { ok: false, fields: { _form: 'Brand must be a JSON object' } };
	}

	const fields: BrandFieldErrors = {};
	const unknownKey = Object.keys(input).find((key) => !Object.hasOwn(BRAND_FIELDS, key));
	if (unknownKey !== undefined) fields._form = `Unknown field: ${unknownKey}`;

	const tokens = {} as Record<BrandTokenKey, string | null>;
	for (const key of BRAND_TOKEN_KEYS) {
		const config = BRAND_FIELDS[key];
		const raw = Object.hasOwn(input, key) ? input[key] : null;
		tokens[key] = null;

		if (raw !== null && raw !== undefined && typeof raw !== 'string') {
			fields[key] = `${config.label} must be text`;
			continue;
		}

		const trimmed = (raw ?? '').trim();
		const value = trimmed === '' ? null : trimmed;

		if (value === null) {
			if (config.required) fields[key] = `${config.label} is required`;
			continue;
		}

		const control = key === 'loginMessage' ? CONTROL_CHARS_EXCEPT_LF : CONTROL_CHARS;
		if (control.test(value)) {
			fields[key] = `${config.label} contains invalid characters`;
			continue;
		}
		if (config.maxLength !== undefined && value.length > config.maxLength) {
			fields[key] = `${config.label} must be ${config.maxLength} characters or fewer`;
			continue;
		}
		if (config.kind === 'color') {
			if (!HEX_COLOUR.test(value)) {
				fields[key] = `${config.label} must be a hex colour like #8200db`;
				continue;
			}
			tokens[key] = value.toLowerCase();
			continue;
		}
		if (key === 'fontStack' && !FONT_STACK.test(value)) {
			fields[key] = 'Font stack may only contain font names, quotes, commas and spaces';
			continue;
		}
		tokens[key] = value;
	}

	if (Object.keys(fields).length > 0) return { ok: false, fields };
	return { ok: true, tokens: tokens as BrandTokens };
}
