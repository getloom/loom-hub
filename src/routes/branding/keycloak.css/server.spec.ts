import { describe, it, expect, afterEach } from 'vitest';
import sinon from 'sinon';
import type { RequestEvent } from '@sveltejs/kit';
import { DEFAULT_BRAND_TOKENS } from '$lib/system/branding/brandTokens';
import { deriveBrand } from '$lib/system/branding/brandDerive';
import { BrandService } from '$lib/system/branding/brandService.server';
import { GET } from './+server';
import { GET as getThemeCss } from '../theme.css/+server';

function stubBrand() {
	const tokens = { ...DEFAULT_BRAND_TOKENS, name: 'Quiche', primary: '#0f766e' };
	sinon.stub(BrandService.prototype, 'get').resolves({
		ok: true,
		data: {
			doc: {
				schemaVersion: 1,
				updatedAt: new Date(7).toISOString(),
				tokens,
				derived: deriveBrand(tokens)
			},
			etag: '"7"',
			version: 7
		},
		code: 200
	});
}

function get(headers: Record<string, string> = {}) {
	return GET({
		request: new Request('http://localhost/branding/keycloak.css', { headers })
	} as unknown as RequestEvent);
}

function getTheme() {
	return getThemeCss({
		request: new Request('http://localhost/branding/theme.css')
	} as unknown as RequestEvent);
}

afterEach(() => sinon.restore());

describe('GET /branding/keycloak.css', () => {
	it('passes a service error through', async () => {
		sinon
			.stub(BrandService.prototype, 'get')
			.resolves({ ok: false, error: 'Brand settings are invalid', code: 500 });

		expect((await get()).status).toBe(500);
	});

	it('serves the brand with caching headers', async () => {
		stubBrand();

		const response = await get();

		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toBe('text/css; charset=utf-8');
		expect(response.headers.get('Cache-Control')).toBe('no-cache');
		expect(response.headers.get('ETag')).toMatch(/^".+"$/);

		expect(await response.text()).toContain('--pf-v5-global--primary-color--100: #0f766e;');
	});

	it('returns 304 when If-None-Match matches', async () => {
		stubBrand();
		const etag = (await get()).headers.get('ETag')!;

		const response = await get({ 'If-None-Match': etag });

		expect(response.status).toBe(304);
		expect(response.headers.get('ETag')).toBe(etag);
		expect(await response.text()).toBe('');
	});

	it('shares its ETag with theme.css', async () => {
		stubBrand();

		const etag = (await get()).headers.get('ETag');

		expect(etag).toBeTruthy();
		expect(etag).toBe((await getTheme()).headers.get('ETag'));
	});
});
