import { describe, it, expect } from 'vitest';
import { BRAND_TOKEN_KEYS, DEFAULT_BRAND_TOKENS, validateBrandTokens } from '@getloom/branding';
import { brandSettingKey, brandTokensToSettings, isBrandSettingKey } from './brandSettings';

describe('brand setting keys', () => {
	it('prefixes token names with branding:', () => {
		expect(brandSettingKey('primaryDark')).toBe('branding:primaryDark');
	});

	it('recognises brand setting keys', () => {
		expect(isBrandSettingKey('branding:name')).toBe(true);
		expect(isBrandSettingKey('invite_count_limit')).toBe(false);
	});

	it('maps every token to a row, storing null as an empty string', () => {
		const rows = brandTokensToSettings(DEFAULT_BRAND_TOKENS);
		expect(Object.keys(rows)).toEqual(BRAND_TOKEN_KEYS.map(brandSettingKey));
		expect(rows['branding:name']).toBe('Loom-Hub');
		expect(rows['branding:primaryDark']).toBe('');
	});

	it('round-trips through validateBrandTokens', () => {
		const rows = brandTokensToSettings(DEFAULT_BRAND_TOKENS);
		const input = Object.fromEntries(BRAND_TOKEN_KEYS.map((k) => [k, rows[brandSettingKey(k)]]));
		expect(validateBrandTokens(input)).toEqual({ ok: true, tokens: DEFAULT_BRAND_TOKENS });
	});
});
