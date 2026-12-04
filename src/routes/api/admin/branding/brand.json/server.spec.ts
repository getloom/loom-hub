import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_BRAND_TOKENS } from '$lib/system/branding/brandTokens';
import { GET, PUT, DELETE } from './+server';

const config = vi.hoisted(() => ({ brandingUploadPath: '' }));
vi.mock('$lib/system/branding/brandingConfig.server', () => config);

function makeEvent(roles: string[], method = 'GET', body?: string): RequestEvent {
	return {
		locals: { roles },
		request: new Request('http://localhost', { method, body })
	} as unknown as RequestEvent;
}

beforeEach(async () => {
	config.brandingUploadPath = await fs.mkdtemp(path.join(os.tmpdir(), 'brand-admin-test-'));
});

afterEach(async () => {
	await fs.rm(config.brandingUploadPath, { recursive: true, force: true });
});

describe('/api/admin/branding/brand.json', () => {
	it.each([
		['GET', GET, undefined],
		['PUT', PUT, JSON.stringify(DEFAULT_BRAND_TOKENS)],
		['DELETE', DELETE, undefined]
	])('%s rejects a non-admin with 403', async (method, handler, body) => {
		await expect(handler(makeEvent(['member'], method, body))).rejects.toMatchObject({
			status: 403
		});
		expect(await fs.readdir(config.brandingUploadPath)).toEqual([]);
	});

	it('GET returns null, then the saved document', async () => {
		const before = await GET(makeEvent(['founder']));
		expect(before.status).toBe(200);
		expect(await before.json()).toBeNull();

		await PUT(
			makeEvent(['founder'], 'PUT', JSON.stringify({ name: 'Quiche', primary: '#0f766e' }))
		);

		const after = await GET(makeEvent(['leader']));
		expect(after.status).toBe(200);
		expect(await after.json()).toMatchObject({
			schemaVersion: 1,
			tokens: { name: 'Quiche', primary: '#0f766e' },
			derived: { primaryContent: '#ffffff' }
		});
	});

	it('PUT returns 400 for a non-JSON body', async () => {
		const response = await PUT(makeEvent(['founder'], 'PUT', '{nope'));

		expect(response.status).toBe(400);
		expect(await response.json()).toBe('Body must be JSON');
	});

	it('PUT returns 422 with field errors', async () => {
		const response = await PUT(makeEvent(['founder'], 'PUT', JSON.stringify({ primary: 'red' })));

		expect(response.status).toBe(422);
		expect(await response.json()).toEqual({
			error: 'Invalid brand',
			fields: {
				name: 'Name is required',
				primary: 'Primary colour must be a hex colour like #8200db'
			}
		});
		expect(await fs.readdir(config.brandingUploadPath)).toEqual([]);
	});

	it('PUT returns 200 with the document', async () => {
		const response = await PUT(makeEvent(['founder'], 'PUT', JSON.stringify(DEFAULT_BRAND_TOKENS)));

		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({ schemaVersion: 1, tokens: DEFAULT_BRAND_TOKENS });
		expect(await fs.readdir(config.brandingUploadPath)).toEqual(['brand.json']);
	});

	it('DELETE removes the brand', async () => {
		await PUT(makeEvent(['founder'], 'PUT', JSON.stringify(DEFAULT_BRAND_TOKENS)));

		const response = await DELETE(makeEvent(['founder'], 'DELETE'));

		expect(response.status).toBe(200);
		expect(await response.json()).toBeNull();
		expect(await fs.readdir(config.brandingUploadPath)).toEqual([]);
	});
});
