import { describe, it, expect, afterEach } from 'vitest';
import sinon from 'sinon';
import type { RequestEvent } from '@sveltejs/kit';
import { BrandService } from '$lib/system/branding/brandService.server';
import { deriveBrand } from '$lib/system/branding/brandDerive';
import { DEFAULT_BRAND_TOKENS } from '$lib/system/branding/brandTokens';
import { GET, PUT, DELETE } from './+server';

function brandRead(tokens = DEFAULT_BRAND_TOKENS) {
	return {
		doc: {
			schemaVersion: 1 as const,
			updatedAt: new Date(7).toISOString(),
			tokens,
			derived: deriveBrand(tokens)
		},
		etag: '"7"',
		version: 7
	};
}

function makeEvent(roles: string[], method = 'GET', body?: string): RequestEvent {
	return {
		locals: { roles },
		request: new Request('http://localhost', { method, body })
	} as unknown as RequestEvent;
}

afterEach(() => sinon.restore());

describe('/api/admin/branding/brand.json', () => {
	it.each([
		['GET', GET, undefined],
		['PUT', PUT, JSON.stringify(DEFAULT_BRAND_TOKENS)],
		['DELETE', DELETE, undefined]
	])('%s rejects a non-admin with 403', async (method, handler, body) => {
		await expect(handler(makeEvent(['member'], method, body))).rejects.toMatchObject({
			status: 403
		});
	});

	it('GET returns the brand document', async () => {
		const tokens = { ...DEFAULT_BRAND_TOKENS, name: 'Quiche', primary: '#0f766e' };
		sinon
			.stub(BrandService.prototype, 'get')
			.resolves({ ok: true, data: brandRead(tokens), code: 200 });

		const response = await GET(makeEvent(['leader']));

		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({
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
	});

	it('PUT returns 200 with the document', async () => {
		const save = sinon
			.stub(BrandService.prototype, 'save')
			.resolves({ ok: true, data: brandRead(), code: 200 });

		const response = await PUT(makeEvent(['founder'], 'PUT', JSON.stringify(DEFAULT_BRAND_TOKENS)));

		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({ schemaVersion: 1, tokens: DEFAULT_BRAND_TOKENS });
		expect(save.calledOnceWith(DEFAULT_BRAND_TOKENS)).toBe(true);
	});

	it('DELETE resets the brand to defaults', async () => {
		const reset = sinon
			.stub(BrandService.prototype, 'reset')
			.resolves({ ok: true, data: null, code: 200 });

		const response = await DELETE(makeEvent(['founder'], 'DELETE'));

		expect(response.status).toBe(200);
		expect(await response.json()).toBeNull();
		expect(reset.calledOnce).toBe(true);
	});
});
