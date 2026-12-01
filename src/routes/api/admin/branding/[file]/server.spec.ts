import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { BRANDING_ASSETS } from '$lib/system/branding/brandingAssets';
import { GET as publicGet } from '../../../../branding/[file]/+server';
import { PUT, DELETE } from './+server';

const config = vi.hoisted(() => ({ brandingUploadPath: '' }));
vi.mock('$lib/system/branding/brandingConfig.server', () => config);

const png = new Uint8Array([...BRANDING_ASSETS['logo.png'].signature, 1, 2, 3]);

function makeEvent(file: string, roles: string[], body?: FormData): RequestEvent {
	return {
		params: { file },
		locals: { roles },
		request: new Request('http://localhost', { method: body ? 'PUT' : 'DELETE', body })
	} as unknown as RequestEvent;
}

function makeForm(field: string, value: string | Blob): FormData {
	const form = new FormData();
	form.set(field, value);
	return form;
}

beforeEach(async () => {
	config.brandingUploadPath = await fs.mkdtemp(path.join(os.tmpdir(), 'branding-upload-test-'));
});

afterEach(async () => {
	await fs.rm(config.brandingUploadPath, { recursive: true, force: true });
});

describe('PUT /api/admin/branding/[file]', () => {
	it('saves an upload that the public route then serves', async () => {
		const form = makeForm('file', new File([png], 'my-logo.png'));

		const response = await PUT(makeEvent('logo.png', ['leader'], form));
		const served = await publicGet({ params: { file: 'logo.png' } } as unknown as RequestEvent);

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ version: expect.any(Number), size: png.length });
		expect(served.status).toBe(200);
		expect(served.headers.get('Content-Type')).toBe('image/png');
		expect(served.headers.get('Content-Length')).toBe(String(png.length));
		expect(served.headers.get('Cache-Control')).toBe('no-cache');
		expect(served.headers.get('ETag')).toMatch(/^".+"$/);
		expect(new Uint8Array(await served.arrayBuffer())).toEqual(png);
	});

	it.each([
		['a missing file field', makeForm('other', 'x')],
		['a text file field', makeForm('file', 'not a file')]
	])('returns 400 for %s', async (_name, form) => {
		const response = await PUT(makeEvent('logo.png', ['founder'], form));

		expect(response.status).toBe(400);
		expect(await response.json()).toBe('file is required');
	});

	it('returns service errors as bare strings', async () => {
		const form = makeForm('file', new File(['not a png'], 'logo.png'));

		const response = await PUT(makeEvent('logo.png', ['founder'], form));

		expect(response.status).toBe(422);
		expect(await response.json()).toBe('Logo must be a PNG file');
	});

	it('rejects a non-admin with 403 and writes nothing', async () => {
		const form = makeForm('file', new File([png], 'logo.png'));

		await expect(PUT(makeEvent('logo.png', ['member'], form))).rejects.toMatchObject({
			status: 403
		});
		expect(await fs.readdir(config.brandingUploadPath)).toEqual([]);
	});
});

describe('DELETE /api/admin/branding/[file]', () => {
	it('removes the file', async () => {
		await fs.writeFile(path.join(config.brandingUploadPath, 'logo.png'), png);

		const response = await DELETE(makeEvent('logo.png', ['founder']));

		expect(response.status).toBe(200);
		expect(await response.json()).toBeNull();
		expect(await fs.readdir(config.brandingUploadPath)).toEqual([]);
	});

	it('returns 404 as a bare string for an unknown name', async () => {
		const response = await DELETE(makeEvent('other.png', ['founder']));

		expect(response.status).toBe(404);
		expect(await response.json()).toBe('Unknown branding file');
	});

	it('rejects a non-admin with 403 and deletes nothing', async () => {
		await fs.writeFile(path.join(config.brandingUploadPath, 'logo.png'), png);

		await expect(DELETE(makeEvent('logo.png', ['member']))).rejects.toMatchObject({
			status: 403
		});
		expect(await fs.readdir(config.brandingUploadPath)).toEqual(['logo.png']);
	});
});
