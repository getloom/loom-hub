import { describe, it, expect } from 'vitest';
import { deriveBrand } from './brandDerive.js';
import { DEFAULT_BRAND_TOKENS, type BrandTokens } from './brandTokens.js';
import { parseBrand } from './parseBrand.js';

// The example document in docs/branding.md.
const example = {
	schemaVersion: 1,
	updatedAt: '2026-12-03T21:00:00.000Z',
	tokens: {
		name: 'Quiche Pizza',
		primary: '#8200db',
		primaryDark: null,
		accent: '#ff6900',
		bgLight: null,
		bgDark: null,
		fontStack: null,
		loginMessage: null,
		ssoLabel: 'Loom',
		emailFromName: null
	},
	derived: {
		primaryDark: '#8200db',
		primaryRgb: '130 0 219',
		primaryDarkRgb: '130 0 219',
		primaryShades: { dark: '#6f00ba', darker: '#5b0099', darkest: '#480078' },
		primaryContent: '#ffffff',
		primaryDarkContent: '#ffffff',
		accentContent: '#000000'
	}
};

const { tokens, derived } = example;
const shades = derived.primaryShades;

function documentFor(brand: BrandTokens) {
	return {
		schemaVersion: 1,
		updatedAt: '2026-12-13T12:00:00.000Z',
		tokens: brand,
		derived: deriveBrand(brand)
	};
}

function without(object: object, key: string) {
	return Object.fromEntries(Object.entries(object).filter(([name]) => name !== key));
}

describe('parseBrand', () => {
	it('returns the documented example unchanged', () => {
		expect(parseBrand(example)).toEqual(example);
	});

	it.each([DEFAULT_BRAND_TOKENS, { ...DEFAULT_BRAND_TOKENS, accent: null }])(
		'accepts a document derived from tokens with accent $accent',
		(brand) => {
			const doc = documentFor(brand);
			expect(parseBrand(doc)).toEqual(doc);
		}
	);

	it('drops unknown keys', () => {
		const doc = {
			...example,
			extra: 1,
			tokens: { ...tokens, extra: 'x' },
			derived: { ...derived, extra: 'x', primaryShades: { ...shades, extra: 'x' } }
		};
		expect(parseBrand(doc)).toStrictEqual(example);
	});

	it.each<[string, unknown]>([
		['null', null],
		['a string', 'brand'],
		['an array', []],
		['schemaVersion 2', { ...example, schemaVersion: 2 }],
		['no updatedAt', without(example, 'updatedAt')],
		['an unparseable updatedAt', { ...example, updatedAt: 'yesterday' }],
		['no tokens', without(example, 'tokens')],
		['no derived', without(example, 'derived')],
		['no name', { ...example, tokens: without(tokens, 'name') }],
		['a non-hex primary', { ...example, tokens: { ...tokens, primary: 'red' } }],
		[
			'a fontStack closing a style tag',
			{ ...example, tokens: { ...tokens, fontStack: '</style>' } }
		]
	])('returns null for %s', (_, body) => {
		expect(parseBrand(body)).toBeNull();
	});

	it.each(Object.keys(derived))('returns null when derived.%s is missing or hostile', (key) => {
		expect(parseBrand({ ...example, derived: without(derived, key) })).toBeNull();
		expect(parseBrand({ ...example, derived: { ...derived, [key]: 'red; }' } })).toBeNull();
	});

	it.each(Object.keys(shades))('returns null when the %s shade is missing or hostile', (key) => {
		for (const primaryShades of [without(shades, key), { ...shades, [key]: 'red; }' }]) {
			expect(parseBrand({ ...example, derived: { ...derived, primaryShades } })).toBeNull();
		}
	});

	it.each(['primaryRgb', 'primaryDarkRgb'])('returns null for a channel above 255 in %s', (key) => {
		expect(parseBrand({ ...example, derived: { ...derived, [key]: '256 0 0' } })).toBeNull();
	});
});
