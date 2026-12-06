import { describe, it, expect } from 'vitest';
import { renderMediaWikiCss } from './brandMediaWikiCss';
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

const NIGHT_BLOCK = 'html:root.skin-theme-clientpref-night {';
const MEDIA = '@media (prefers-color-scheme: dark) {';

describe('renderMediaWikiCss', () => {
	it('renders the default tokens', () => {
		expect(renderMediaWikiCss(doc(DEFAULT_BRAND_TOKENS))).toMatchSnapshot();
	});

	it('renders every optional token', () => {
		const css = renderMediaWikiCss(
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
		const [light] = renderMediaWikiCss(doc(DEFAULT_BRAND_TOKENS)).split(NIGHT_BLOCK);
		expect(light).toContain('--color-progressive: #8200db;');
		expect(light).toContain('--background-color-progressive: #8200db;');
		expect(light).toContain('--border-color-progressive: #8200db;');
		expect(light).toContain('--outline-color-progressive--focus: #8200db;');
		expect(light).toContain(
			'html:root .cdx-button--action-progressive.cdx-button--weight-primary {\n\tcolor: #ffffff;'
		);
	});

	it('uses the derived dark primary in the forced-dark block', () => {
		const css = renderMediaWikiCss(doc({ ...DEFAULT_BRAND_TOKENS, primaryDark: '#facc15' }));
		const [, afterNight] = css.split(NIGHT_BLOCK);
		const night = afterNight.split(MEDIA)[0];
		expect(night).toContain('--color-progressive: #facc15;');
		expect(night).toContain('--background-color-progressive: #facc15;');
		expect(night).toContain(
			'html:root.skin-theme-clientpref-night .cdx-button--action-progressive.cdx-button--weight-primary {\n\tcolor: #000000;'
		);
	});

	it('scopes the OS dark block inside the prefers-color-scheme media query', () => {
		const css = renderMediaWikiCss(doc({ ...DEFAULT_BRAND_TOKENS, primaryDark: '#facc15' }));
		const [before, media] = css.split(MEDIA);
		expect(before).not.toContain('skin-theme-clientpref-os');
		expect(media).toContain('html:root.skin-theme-clientpref-os {');
		expect(media).toContain('--color-progressive: #facc15;');
		expect(media).toContain('html:root.skin-theme-clientpref-os .cdx-button--action-progressive');
		expect(media).toContain('color: #000000;');
	});

	it('includes font rules only when fontStack is set', () => {
		expect(renderMediaWikiCss(doc({ ...DEFAULT_BRAND_TOKENS, fontStack: null }))).not.toContain(
			'font-family'
		);
		const css = renderMediaWikiCss(doc({ ...DEFAULT_BRAND_TOKENS, fontStack: 'Georgia, serif' }));
		expect(css.match(/font-family: Georgia, serif;/g)).toHaveLength(1);
		expect(css).toContain('html:root body,');
	});

	it('never emits accent, backgrounds or free-text tokens', () => {
		const css = renderMediaWikiCss(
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
