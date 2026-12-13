import { describe, it, expect } from 'vitest';
import { renderThemeCss } from './brandCss.js';
import { deriveBrand } from './brandDerive.js';
import {
	BRAND_SCHEMA_VERSION,
	DEFAULT_BRAND_TOKENS,
	type BrandDocument,
	type BrandTokens
} from './brandTokens.js';

function doc(tokens: BrandTokens): BrandDocument {
	return {
		schemaVersion: BRAND_SCHEMA_VERSION,
		updatedAt: '2026-12-03T21:00:00.000Z',
		tokens,
		derived: deriveBrand(tokens)
	};
}

describe('renderThemeCss', () => {
	it('renders the default tokens', () => {
		expect(renderThemeCss(doc(DEFAULT_BRAND_TOKENS))).toMatchSnapshot();
	});

	it('omits optional lines when their tokens are null', () => {
		const css = renderThemeCss(doc({ ...DEFAULT_BRAND_TOKENS, accent: null, fontStack: null }));
		expect(css).not.toContain('--color-secondary');
		expect(css).not.toContain('--font-sans');
	});

	it('includes the font stack in the light block only', () => {
		const css = renderThemeCss(doc({ ...DEFAULT_BRAND_TOKENS, fontStack: 'Georgia, serif' }));
		expect(css.match(/--font-sans: Georgia, serif;/g)).toHaveLength(1);
	});

	it('uses the derived dark primary in both dark blocks', () => {
		const css = renderThemeCss(doc({ ...DEFAULT_BRAND_TOKENS, primaryDark: '#facc15' }));
		const [light, media, darkClass] = css.split(
			/@media \(prefers-color-scheme: dark\)|html:root\.dark \{/
		);
		expect(light).toContain('--color-primary: #8200db;');
		expect(light).toContain('--color-primary-content: #ffffff;');
		for (const dark of [media, darkClass]) {
			expect(dark).toContain('--color-primary: #facc15;');
			expect(dark).toContain('--color-primary-content: #000000;');
		}
	});
});
