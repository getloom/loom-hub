import { describe, it, expect, afterEach, vi } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { BRAND_FILE, BrandService } from './brandService.server';
import { deriveBrand } from './brandDerive';
import { DEFAULT_BRAND_TOKENS } from './brandTokens';

const tempDirs: string[] = [];
const fixedNow = new Date('2026-12-03T21:00:00.000Z');

async function makeService() {
	const parent = await fs.mkdtemp(path.join(os.tmpdir(), 'brand-service-test-'));
	tempDirs.push(parent);
	const dir = path.join(parent, 'branding');
	return { dir, service: new BrandService(dir, () => fixedNow) };
}

async function listDir(dir: string): Promise<string[]> {
	return fs.readdir(dir).catch(() => []);
}

afterEach(async () => {
	vi.restoreAllMocks();
	await Promise.all(tempDirs.map((dir) => fs.rm(dir, { recursive: true, force: true })));
	tempDirs.length = 0;
});

describe('BrandService', () => {
	it('returns null when there is no brand file', async () => {
		const { service } = await makeService();

		expect(await service.get()).toEqual({ ok: true, data: null, code: 200 });
		expect(await service.summary()).toBeNull();
	});

	it('saves a normalized document atomically with mode 0644', async () => {
		const { dir, service } = await makeService();

		const result = await service.save({ name: ' Quiche Pizza ', primary: '#0F766E', accent: '' });

		const tokens = {
			...DEFAULT_BRAND_TOKENS,
			name: 'Quiche Pizza',
			primary: '#0f766e',
			accent: null
		};
		const expected = {
			schemaVersion: 1,
			updatedAt: '2026-12-03T21:00:00.000Z',
			tokens,
			derived: deriveBrand(tokens)
		};
		expect(result).toEqual({
			ok: true,
			data: { doc: expected, etag: expect.stringMatching(/^".+"$/), version: expect.any(Number) },
			code: 200
		});
		expect(await listDir(dir)).toEqual([BRAND_FILE]);

		const file = path.join(dir, BRAND_FILE);
		const text = await fs.readFile(file, 'utf8');
		expect(text).toBe(JSON.stringify(expected, null, '\t') + '\n');
		expect((await fs.stat(file)).mode & 0o777).toBe(0o644);
		expect((await fs.stat(dir)).mode & 0o777).toBe(0o755);
	});

	it('returns 422 with field errors and writes nothing for invalid input', async () => {
		const { dir, service } = await makeService();

		const result = await service.save({ name: '', primary: '#abc' });

		expect(result).toEqual({
			ok: false,
			error: 'Invalid brand',
			fields: {
				name: 'Name is required',
				primary: 'Primary colour must be a hex colour like #8200db'
			},
			code: 422
		});
		expect(await listDir(dir)).toEqual([]);
	});

	it('recomputes derived values instead of trusting the file', async () => {
		const { dir, service } = await makeService();
		await service.save(DEFAULT_BRAND_TOKENS);
		const file = path.join(dir, BRAND_FILE);
		const stored = JSON.parse(await fs.readFile(file, 'utf8'));
		stored.derived.primaryContent = '#123456';
		await fs.writeFile(file, JSON.stringify(stored));

		const result = await service.get();

		if (!result.ok || !result.data) throw new Error('expected a brand');
		expect(result.data.doc.derived).toEqual(deriveBrand(DEFAULT_BRAND_TOKENS));
	});

	it.each([
		['corrupt JSON', '{not json'],
		['an unknown schemaVersion', JSON.stringify({ schemaVersion: 2, updatedAt: 'x', tokens: {} })],
		[
			'invalid tokens',
			JSON.stringify({ schemaVersion: 1, updatedAt: 'x', tokens: { name: '', primary: 'red' } })
		]
	])('handles %s on disk without throwing', async (_name, contents) => {
		const { dir, service } = await makeService();
		await fs.mkdir(dir, { recursive: true });
		await fs.writeFile(path.join(dir, BRAND_FILE), contents);
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});

		expect(await service.get()).toEqual({ ok: false, error: 'Brand file is invalid', code: 500 });
		expect(await service.summary()).toBeNull();
		expect(log).toHaveBeenCalled();
	});

	it('removes the file, and removing again succeeds', async () => {
		const { dir, service } = await makeService();
		await service.save(DEFAULT_BRAND_TOKENS);

		expect(await service.remove()).toEqual({ ok: true, data: null, code: 200 });
		expect(await service.remove()).toEqual({ ok: true, data: null, code: 200 });
		expect(await listDir(dir)).toEqual([]);
	});

	it('summarizes the name and version', async () => {
		const { dir, service } = await makeService();
		await service.save({ ...DEFAULT_BRAND_TOKENS, name: 'Quiche Pizza' });
		const { mtimeMs } = await fs.stat(path.join(dir, BRAND_FILE));

		expect(await service.summary()).toEqual({ name: 'Quiche Pizza', version: Math.floor(mtimeMs) });
	});
});
