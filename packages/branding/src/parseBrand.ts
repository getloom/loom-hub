import {
	BRAND_SCHEMA_VERSION,
	BRAND_TOKEN_KEYS,
	validateBrandTokens,
	type BrandDocument
} from './brandTokens.js';

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const RGB = /^(\d{1,3}) (\d{1,3}) (\d{1,3})$/;

function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isHex(value: unknown): value is string {
	return typeof value === 'string' && HEX_COLOR.test(value);
}

function isRgb(value: unknown): value is string {
	const match = typeof value === 'string' ? RGB.exec(value) : null;
	return !!match && match.slice(1).every((channel) => Number(channel) <= 255);
}

/**
 * Validates a fetched brand.json. Returns null for anything invalid or of an unknown
 * schemaVersion. Unknown keys are dropped, so a newer hub may add tokens.
 */
export function parseBrand(body: unknown): BrandDocument | null {
	if (!isObject(body) || body.schemaVersion !== BRAND_SCHEMA_VERSION) return null;
	const { updatedAt, tokens, derived } = body;
	if (typeof updatedAt !== 'string' || Number.isNaN(Date.parse(updatedAt))) return null;
	if (!isObject(tokens) || !isObject(derived)) return null;

	// validateBrandTokens rejects unknown keys, so pick the known ones first.
	const result = validateBrandTokens(
		Object.fromEntries(BRAND_TOKEN_KEYS.map((key) => [key, tokens[key]]))
	);
	if (!result.ok) return null;

	const { primaryDark, primaryRgb, primaryDarkRgb, primaryShades } = derived;
	const { primaryContent, primaryDarkContent, accentContent } = derived;
	if (!isHex(primaryDark) || !isHex(primaryContent) || !isHex(primaryDarkContent)) return null;
	if (!isRgb(primaryRgb) || !isRgb(primaryDarkRgb)) return null;
	if (accentContent !== null && !isHex(accentContent)) return null;
	if (!isObject(primaryShades)) return null;
	const { dark, darker, darkest } = primaryShades;
	if (!isHex(dark) || !isHex(darker) || !isHex(darkest)) return null;

	return {
		schemaVersion: BRAND_SCHEMA_VERSION,
		updatedAt,
		tokens: result.tokens,
		derived: {
			primaryDark,
			primaryRgb,
			primaryDarkRgb,
			primaryShades: { dark, darker, darkest },
			primaryContent,
			primaryDarkContent,
			accentContent
		}
	};
}
