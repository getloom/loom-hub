import { describe, it, expect } from 'vitest';
import {
	BRAND_TOKEN_KEYS,
	DEFAULT_BRAND_TOKENS,
	brandSettingKey,
	brandTokensToSettings,
	isBrandSettingKey,
	validateBrandTokens,
	type BrandTokens
} from './brandTokens';

function valid(input: unknown): BrandTokens {
	const result = validateBrandTokens(input);
	if (!result.ok) throw new Error(`expected valid, got ${JSON.stringify(result.fields)}`);
	return result.tokens;
}

function fields(input: unknown) {
	const result = validateBrandTokens(input);
	if (result.ok) throw new Error('expected invalid');
	return result.fields;
}

describe('validateBrandTokens', () => {
	it('accepts the defaults unchanged', () => {
		expect(valid(DEFAULT_BRAND_TOKENS)).toEqual(DEFAULT_BRAND_TOKENS);
	});

	it('treats missing optional keys as null', () => {
		expect(valid({ name: 'Quiche Pizza', primary: '#8200db' })).toEqual({
			...DEFAULT_BRAND_TOKENS,
			name: 'Quiche Pizza',
			accent: null
		});
	});

	it('trims values and turns empty strings into null', () => {
		const tokens = valid({
			...DEFAULT_BRAND_TOKENS,
			name: '  Quiche  ',
			accent: '   ',
			ssoLabel: ''
		});
		expect(tokens.name).toBe('Quiche');
		expect(tokens.accent).toBeNull();
		expect(tokens.ssoLabel).toBeNull();
	});

	it('lowercases hex colours', () => {
		expect(valid({ ...DEFAULT_BRAND_TOKENS, primary: '#0F766E' }).primary).toBe('#0f766e');
	});

	it.each(['#abc', '8200db', '#8200dg', '#8200db0', 'red'])('rejects colour %s', (primary) => {
		expect(fields({ ...DEFAULT_BRAND_TOKENS, primary }).primary).toBe(
			'Primary colour must be a hex colour like #8200db'
		);
	});

	it('requires name and primary', () => {
		expect(fields({ name: ' ', primary: null })).toEqual({
			name: 'Name is required',
			primary: 'Primary colour is required'
		});
	});

	it('rejects unknown keys', () => {
		expect(fields({ ...DEFAULT_BRAND_TOKENS, logo: 'x' })._form).toBe('Unknown field: logo');
	});

	it.each([null, 'brand', 42, [], ['name']])('rejects non-object body %j', (input) => {
		expect(fields(input)).toEqual({ _form: 'Brand must be a JSON object' });
	});

	it('rejects non-string values', () => {
		expect(fields({ ...DEFAULT_BRAND_TOKENS, name: 42 }).name).toBe('Name must be text');
	});

	it('enforces maxLength after trimming', () => {
		expect(
			valid({ ...DEFAULT_BRAND_TOKENS, ssoLabel: ` ${'a'.repeat(32)} ` }).ssoLabel
		).toHaveLength(32);
		expect(fields({ ...DEFAULT_BRAND_TOKENS, ssoLabel: 'a'.repeat(33) }).ssoLabel).toBe(
			'SSO button label must be 32 characters or fewer'
		);
	});

	it.each(['Quiche\r\nBcc: x@example.com', 'Quiche\nPizza', 'Quiche\rPizza'])(
		'rejects CR/LF in emailFromName: %j',
		(emailFromName) => {
			expect(fields({ ...DEFAULT_BRAND_TOKENS, emailFromName }).emailFromName).toBe(
				'Email sender name contains invalid characters'
			);
		}
	);

	it('allows newlines in loginMessage but no other control characters', () => {
		expect(valid({ ...DEFAULT_BRAND_TOKENS, loginMessage: 'Hello\nWorld' }).loginMessage).toBe(
			'Hello\nWorld'
		);
		expect(fields({ ...DEFAULT_BRAND_TOKENS, loginMessage: 'Hello\u0007' }).loginMessage).toBe(
			'Login message contains invalid characters'
		);
	});

	it('accepts a normal font stack', () => {
		const fontStack = `"Segoe UI", system-ui, Georgia, serif`;
		expect(valid({ ...DEFAULT_BRAND_TOKENS, fontStack }).fontStack).toBe(fontStack);
	});

	it.each(['a;}body{x:y', '</style>', 'url(x)', 'a\\62 ody'])(
		'rejects font stack injection %j',
		(fontStack) => {
			expect(fields({ ...DEFAULT_BRAND_TOKENS, fontStack }).fontStack).toBe(
				'Font stack may only contain font names, quotes, commas and spaces'
			);
		}
	);

	it('returns every error together', () => {
		expect(fields({ name: '', primary: '#abc', accent: 5, fontStack: 'a;b', extra: true })).toEqual(
			{
				_form: 'Unknown field: extra',
				name: 'Name is required',
				primary: 'Primary colour must be a hex colour like #8200db',
				accent: 'Accent colour must be text',
				fontStack: 'Font stack may only contain font names, quotes, commas and spaces'
			}
		);
	});
});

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
		expect(valid(input)).toEqual(DEFAULT_BRAND_TOKENS);
	});
});
