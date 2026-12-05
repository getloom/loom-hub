import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { BrandService } from '$lib/system/branding/brandService.server';
import { GET } from './+server';
import { GET as getThemeCss } from '../theme.css/+server';

const config = vi.hoisted(() => ({ brandingUploadPath: '' }));
vi.mock('$lib/system/branding/brandingConfig.server', () => config);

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

beforeEach(async () => {
	config.brandingUploadPath = await fs.mkdtemp(path.join(os.tmpdir(), 'brand-public-test-'));
});

afterEach(async () => {
	await fs.rm(config.brandingUploadPath, { recursive: true, force: true });
});

describe('GET /branding/keycloak.css', () => {
	it('returns 404 when there is no brand', async () => {
		const response = await get();

		expect(response.status).toBe(404);
	});

	it('serves the brand with caching headers', async () => {
		await new BrandService().save({ name: 'Quiche', primary: '#0f766e' });

		const response = await get();

		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toBe('text/css; charset=utf-8');
		expect(response.headers.get('Cache-Control')).toBe('no-cache');
		expect(response.headers.get('ETag')).toMatch(/^".+"$/);

		expect(await response.text()).toContain('--pf-v5-global--primary-color--100: #0f766e;');
	});

	it('returns 304 when If-None-Match matches', async () => {
		await new BrandService().save({ name: 'Quiche', primary: '#0f766e' });
		const etag = (await get()).headers.get('ETag')!;

		const response = await get({ 'If-None-Match': etag });

		expect(response.status).toBe(304);
		expect(response.headers.get('ETag')).toBe(etag);
		expect(await response.text()).toBe('');
	});

	it('shares its ETag with theme.css', async () => {
		await new BrandService().save({ name: 'Quiche', primary: '#0f766e' });

		const etag = (await get()).headers.get('ETag');

		expect(etag).toBeTruthy();
		expect(etag).toBe((await getTheme()).headers.get('ETag'));
	});
});
