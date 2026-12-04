// Runs in the browser project, so the real cascade is checked against the hub's layout.css
// (which imports the layerstack theme), not just the generated text.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../../routes/layout.css';
import { renderThemeCss } from './brandCss';
import { deriveBrand } from './brandDerive';
import { DEFAULT_BRAND_TOKENS, type BrandTokens } from './brandTokens';

const tokens: BrandTokens = {
	...DEFAULT_BRAND_TOKENS,
	primary: '#0f766e',
	primaryDark: '#facc15',
	accent: '#f59e0b'
};

let style: HTMLStyleElement;

function variable(name: string): string {
	return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

beforeEach(() => {
	style = document.createElement('style');
	style.textContent = renderThemeCss({
		schemaVersion: 1,
		updatedAt: '2026-12-03T21:00:00.000Z',
		tokens,
		derived: deriveBrand(tokens)
	});
	// First in <head>, so it must win on specificity alone, as with Vite's injected styles in dev.
	document.head.prepend(style);
});

afterEach(() => {
	style.remove();
	document.documentElement.classList.remove('dark');
	delete document.documentElement.dataset.theme;
});

describe('theme.css in the hub cascade', () => {
	it('overrides the compiled primary and accent in light mode', () => {
		expect(variable('--color-primary')).toBe('#0f766e');
		expect(variable('--color-primary-content')).toBe('#ffffff');
		expect(variable('--color-secondary')).toBe('#f59e0b');
	});

	it('overrides layout.css :root.dark once svelte-ux adds the dark class', () => {
		document.documentElement.classList.add('dark');

		expect(variable('--color-primary')).toBe('#facc15');
		expect(variable('--color-primary-content')).toBe('#000000');
		expect(variable('--color-secondary')).toBe('#f59e0b');
	});

	it('overrides an explicit layerstack theme', () => {
		document.documentElement.dataset.theme = 'light';

		expect(variable('--color-primary')).toBe('#0f766e');
	});
});
