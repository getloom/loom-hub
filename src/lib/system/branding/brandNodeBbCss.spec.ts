import { describe, it, expect } from 'vitest';
import { renderNodeBbCss, DARK_SKINS } from './brandNodeBbCss';
import { deriveBrand } from './brandDerive';
import {
	BRAND_SCHEMA_VERSION,
	DEFAULT_BRAND_TOKENS,
	type BrandDocument,
	type BrandTokens
} from './brandTokens';

function doc(tokens: BrandTokens): BrandDocument {
	return {
		schemaVersion: BRAND_SCHEMA_VERSION,
		updatedAt: '2026-12-03T21:00:00.000Z',
		tokens,
		derived: deriveBrand(tokens)
	};
}

const FIRST_DARK = 'html:root body.skin-cyborg,';

describe('renderNodeBbCss', () => {
	it('renders the default tokens', () => {
		expect(renderNodeBbCss(doc(DEFAULT_BRAND_TOKENS))).toMatchSnapshot();
	});

	it('renders every optional token', () => {
		const css = renderNodeBbCss(
			doc({
				...DEFAULT_BRAND_TOKENS,
				primaryDark: '#facc15',
				bgLight: '#f5f5f4',
				bgDark: '#1c1917',
				fontStack: 'Georgia, serif'
			})
		);
		expect(css).toMatchSnapshot();
	});

	it('uses the light primary and its contrast text in the light block', () => {
		const [light] = renderNodeBbCss(doc(DEFAULT_BRAND_TOKENS)).split(FIRST_DARK);
		expect(light).toContain('--bs-primary: #8200db;');
		expect(light).toContain('--bs-primary-rgb: 130, 0, 219;');
		expect(light).toContain('html:root .btn-primary {\n\t--bs-btn-color: #ffffff;');
		expect(light).toContain('--bs-btn-bg: #8200db;');
	});

	it('uses the derived dark primary and its contrast text on every dark skin', () => {
		const css = renderNodeBbCss(doc({ ...DEFAULT_BRAND_TOKENS, primaryDark: '#facc15' }));
		const [, dark] = css.split(FIRST_DARK);
		expect(dark).toContain('--bs-primary: #facc15;');
		expect(dark).toContain('--bs-btn-color: #000000;');
		expect(dark).toContain('--bs-btn-bg: #facc15;');
		for (const skin of DARK_SKINS) {
			expect(css).toContain(`html:root body.skin-${skin} .btn-primary`);
		}
	});

	it('starts every selector with html:root', () => {
		const css = renderNodeBbCss(doc({ ...DEFAULT_BRAND_TOKENS, fontStack: 'Georgia, serif' }));
		const selectors = css
			.split('\n')
			.filter((line) => !line.startsWith('\t') && !line.startsWith('/*') && line.trim() !== '}')
			.filter((line) => line.trim() !== '')
			.map((line) => line.replace(/ \{$/, '').replace(/,$/, ''));
		expect(selectors.length).toBeGreaterThan(0);
		for (const selector of selectors) {
			expect(selector.startsWith('html:root')).toBe(true);
		}
	});

	it('includes font rules only when fontStack is set', () => {
		const none = renderNodeBbCss(doc({ ...DEFAULT_BRAND_TOKENS, fontStack: null }));
		expect(none).not.toContain('font-family');
		const css = renderNodeBbCss(doc({ ...DEFAULT_BRAND_TOKENS, fontStack: 'Georgia, serif' }));
		expect(css.match(/(?<!-)font-family: Georgia, serif;/g)).toHaveLength(1);
		expect(css).toContain('--bs-body-font-family: Georgia, serif;');
	});

	it('never emits accent, backgrounds or free-text tokens', () => {
		const css = renderNodeBbCss(
			doc({
				...DEFAULT_BRAND_TOKENS,
				accent: '#123456',
				bgLight: '#abcdef',
				bgDark: '#fedcba',
				name: 'Evil}',
				loginMessage: 'Welcome</style>',
				ssoLabel: 'Sign in ;',
				emailFromName: 'Mailer{'
			})
		);
		for (const value of ['#123456', '#abcdef', '#fedcba', 'Evil', 'Welcome', 'Sign in', 'Mailer']) {
			expect(css).not.toContain(value);
		}
	});
});
