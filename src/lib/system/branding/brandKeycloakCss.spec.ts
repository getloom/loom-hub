import { describe, it, expect } from 'vitest';
import { renderKeycloakCss } from './brandKeycloakCss';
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

const DARK_BLOCK = 'html:root.pf-v5-theme-dark {';

describe('renderKeycloakCss', () => {
	it('renders the default tokens', () => {
		expect(renderKeycloakCss(doc(DEFAULT_BRAND_TOKENS))).toMatchSnapshot();
	});

	it('renders every optional token', () => {
		const css = renderKeycloakCss(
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

	it('uses the light primary and its contrast text outside dark mode', () => {
		const [light] = renderKeycloakCss(doc(DEFAULT_BRAND_TOKENS)).split(DARK_BLOCK);
		expect(light).toContain('--pf-v5-global--primary-color--100: #8200db;');
		expect(light).toContain('--pf-v5-c-button--m-primary--Color: #ffffff;');
	});

	it('uses the derived dark primary for the dark button', () => {
		const css = renderKeycloakCss(doc({ ...DEFAULT_BRAND_TOKENS, primaryDark: '#facc15' }));
		const [, dark] = css.split(DARK_BLOCK);
		expect(dark).toContain('--pf-v5-global--primary-color--300: #facc15;');
		expect(dark).toContain('--pf-v5-global--primary-color--400: #000000;');
		expect(dark).toContain('--pf-v5-c-button--m-primary--hover--Color: #000000;');
	});

	it('always points kc-logo-text at the hub logo', () => {
		const css = renderKeycloakCss(doc(DEFAULT_BRAND_TOKENS));
		expect(css).toContain(
			'html:root div.kc-logo-text {\n\tbackground-image: url("/branding/logo.png");\n}'
		);
	});

	it('omits background rules when bgLight and bgDark are null', () => {
		const css = renderKeycloakCss(doc({ ...DEFAULT_BRAND_TOKENS, bgLight: null, bgDark: null }));
		expect(css).not.toContain(' body {');
		expect(css).not.toContain('#kc-header-wrapper');
	});

	it('scopes each background to its own mode', () => {
		const lightOnly = renderKeycloakCss(doc({ ...DEFAULT_BRAND_TOKENS, bgLight: '#ffffff' }));
		expect(lightOnly).toContain(
			'html.login-pf:not(.pf-v5-theme-dark) body {\n\tbackground: #ffffff;'
		);
		expect(lightOnly).toContain(
			'html.login-pf:not(.pf-v5-theme-dark) #kc-header-wrapper {\n\t--pf-v5-global--Color--light-100: #000000;'
		);
		expect(lightOnly).not.toContain('html.login-pf.pf-v5-theme-dark');

		const darkOnly = renderKeycloakCss(doc({ ...DEFAULT_BRAND_TOKENS, bgDark: '#000000' }));
		expect(darkOnly).toContain('html.login-pf.pf-v5-theme-dark body {\n\tbackground: #000000;');
		expect(darkOnly).toContain(
			'html.login-pf.pf-v5-theme-dark #kc-header-wrapper {\n\t--pf-v5-global--Color--light-100: #ffffff;'
		);
		expect(darkOnly).not.toContain('html.login-pf:not(.pf-v5-theme-dark)');
	});

	it('includes font families only when fontStack is set', () => {
		expect(renderKeycloakCss(doc({ ...DEFAULT_BRAND_TOKENS, fontStack: null }))).not.toContain(
			'FontFamily'
		);
		const css = renderKeycloakCss(doc({ ...DEFAULT_BRAND_TOKENS, fontStack: 'Georgia, serif' }));
		expect(css.match(/--pf-v5-global--FontFamily--text: Georgia, serif;/g)).toHaveLength(1);
	});

	it('never emits accent or free-text tokens', () => {
		const css = renderKeycloakCss(
			doc({
				...DEFAULT_BRAND_TOKENS,
				accent: '#123456',
				name: 'Evil}',
				loginMessage: 'Welcome</style>',
				ssoLabel: 'Sign in ;',
				emailFromName: 'Mailer{'
			})
		);
		for (const value of ['#123456', 'Evil', 'Welcome', 'Sign in', 'Mailer']) {
			expect(css).not.toContain(value);
		}
	});
});
