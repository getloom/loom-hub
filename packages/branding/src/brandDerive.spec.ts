import { describe, it, expect } from 'vitest';
import { contrastText, deriveBrand, hexToRgb, rgbToHex, shade } from './brandDerive.js';
import { DEFAULT_BRAND_TOKENS } from './brandTokens.js';

describe('hexToRgb / rgbToHex', () => {
	it.each(['#000000', '#ffffff', '#8200db', '#ff6900', '#0f766e'])('round-trips %s', (hex) => {
		expect(rgbToHex(hexToRgb(hex))).toBe(hex);
	});

	it('parses channels', () => {
		expect(hexToRgb('#8200db')).toEqual([130, 0, 219]);
	});

	it('clamps and rounds channels', () => {
		expect(rgbToHex([-5, 127.6, 300])).toBe('#0080ff');
	});
});

describe('shade', () => {
	it('returns the color unchanged at 0', () => {
		expect(shade('#8200db', 0)).toBe('#8200db');
	});

	it('returns black at 1', () => {
		expect(shade('#8200db', 1)).toBe('#000000');
	});

	it('mixes toward black', () => {
		expect(shade('#ffffff', 0.5)).toBe('#808080');
	});
});

describe('contrastText', () => {
	it.each([
		['#ffffff', '#000000'],
		['#000000', '#ffffff'],
		['#8200db', '#ffffff'],
		['#ff6900', '#000000'],
		['#facc15', '#000000'],
		['#0f766e', '#ffffff']
	])('%s → %s', (background, text) => {
		expect(contrastText(background)).toBe(text);
	});
});

describe('deriveBrand', () => {
	it('derives values for the defaults', () => {
		expect(deriveBrand(DEFAULT_BRAND_TOKENS)).toEqual({
			primaryDark: '#8200db',
			primaryRgb: '130 0 219',
			primaryDarkRgb: '130 0 219',
			primaryShades: { dark: '#6f00ba', darker: '#5b0099', darkest: '#480078' },
			primaryContent: '#ffffff',
			primaryDarkContent: '#ffffff',
			accentContent: '#000000'
		});
	});

	it('uses primaryDark when set', () => {
		const derived = deriveBrand({ ...DEFAULT_BRAND_TOKENS, primaryDark: '#facc15' });
		expect(derived.primaryDark).toBe('#facc15');
		expect(derived.primaryDarkRgb).toBe('250 204 21');
		expect(derived.primaryDarkContent).toBe('#000000');
		expect(derived.primaryContent).toBe('#ffffff');
	});

	it('leaves accentContent null without an accent', () => {
		expect(deriveBrand({ ...DEFAULT_BRAND_TOKENS, accent: null }).accentContent).toBeNull();
	});
});
