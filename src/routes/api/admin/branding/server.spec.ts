import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { GET } from './+server';

const config = vi.hoisted(() => ({ brandingUploadPath: '' }));
vi.mock('$lib/system/branding/brandingConfig.server', () => config);

function makeEvent(roles: string[]): RequestEvent {
	return { locals: { roles } } as unknown as RequestEvent;
}

beforeEach(async () => {
	config.brandingUploadPath = await fs.mkdtemp(path.join(os.tmpdir(), 'branding-status-test-'));
});

afterEach(async () => {
	await fs.rm(config.brandingUploadPath, { recursive: true, force: true });
});

describe('GET /api/admin/branding', () => {
	it.each(['founder', 'leader'])('returns the status to a %s', async (role) => {
		await fs.writeFile(path.join(config.brandingUploadPath, 'logo.png'), 'abc');

		const response = await GET(makeEvent([role]));

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			'logo.png': { version: expect.any(Number), size: 3 },
			'favicon.ico': null
		});
	});

	it('rejects a non-admin with 403', async () => {
		await expect(GET(makeEvent(['member']))).rejects.toMatchObject({ status: 403 });
	});
});
