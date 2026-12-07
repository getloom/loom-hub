import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { GET } from './+server';

const config = vi.hoisted(() => ({ brandingUploadPath: '' }));
vi.mock('$lib/system/branding/brandingConfig.server', () => config);

function get(file: string) {
	return GET({ params: { file } } as unknown as RequestEvent);
}

beforeEach(async () => {
	config.brandingUploadPath = await fs.mkdtemp(path.join(os.tmpdir(), 'branding-public-test-'));
});

afterEach(async () => {
	await fs.rm(config.brandingUploadPath, { recursive: true, force: true });
});

describe('GET /branding/[file]', () => {
	it('serves a custom favicon', async () => {
		await fs.writeFile(path.join(config.brandingUploadPath, 'favicon.ico'), 'icon');

		const response = await get('favicon.ico');

		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toBe('image/x-icon');
		expect(await response.text()).toBe('icon');
	});

	it('serves the default favicon when there is no custom one', async () => {
		const expected = await fs.readFile('src/lib/system/branding/defaults/favicon.ico');

		const response = await get('favicon.ico');

		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toBe('image/x-icon');
		expect(response.headers.get('Cache-Control')).toBe('no-cache');
		expect(response.headers.get('ETag')).toBeTruthy();
		expect(Buffer.from(await response.arrayBuffer()).equals(expected)).toBe(true);
	});

	it('serves a custom logo', async () => {
		await fs.writeFile(path.join(config.brandingUploadPath, 'logo.png'), 'logo');

		const response = await get('logo.png');

		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toBe('image/png');
		expect(await response.text()).toBe('logo');
	});

	it('serves the default logo when there is no custom one', async () => {
		const expected = await fs.readFile('src/lib/system/branding/defaults/logo.png');

		const response = await get('logo.png');

		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toBe('image/png');
		expect(response.headers.get('Cache-Control')).toBe('no-cache');
		expect(response.headers.get('ETag')).toBeTruthy();
		expect(Buffer.from(await response.arrayBuffer()).equals(expected)).toBe(true);
	});

	it.each(['unknown.png', 'constructor'])('returns 404 for %s', async (file) => {
		const response = await get(file);

		expect(response.status).toBe(404);
	});
});
