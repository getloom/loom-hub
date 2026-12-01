import { describe, it, expect, afterEach, vi } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { BRANDING_ASSETS, type BrandingFile } from './brandingAssets';
import { BrandingService } from './brandingService.server';

const tempDirs: string[] = [];
const files = Object.keys(BRANDING_ASSETS) as BrandingFile[];

async function makeParent(): Promise<string> {
	const parent = await fs.mkdtemp(path.join(os.tmpdir(), 'branding-service-test-'));
	tempDirs.push(parent);
	return parent;
}

async function makeService() {
	const dir = path.join(await makeParent(), 'branding');
	return { dir, service: new BrandingService(dir) };
}

function makeBytes(file: BrandingFile, length = 32, fill = 1): Buffer {
	const bytes = Buffer.alloc(length, fill);
	Buffer.from(BRANDING_ASSETS[file].signature).copy(bytes);
	return bytes;
}

function makeUpload(bytes: Buffer): File {
	return new File([new Uint8Array(bytes)], 'upload.bin');
}

async function listDir(dir: string): Promise<string[]> {
	return fs.readdir(dir).catch(() => []);
}

afterEach(async () => {
	vi.restoreAllMocks();
	await Promise.all(tempDirs.map((dir) => fs.rm(dir, { recursive: true, force: true })));
	tempDirs.length = 0;
});

describe('BrandingService', () => {
	it('reports both files as null when the directory is missing', async () => {
		const { service } = await makeService();

		expect(await service.status()).toEqual({
			ok: true,
			data: { 'logo.png': null, 'favicon.ico': null },
			code: 200
		});
		expect(await service.version('logo.png')).toBeNull();
	});

	it.each(files)('saves and reads back %s', async (file) => {
		const { service } = await makeService();
		const bytes = makeBytes(file);

		const saved = await service.save(file, makeUpload(bytes));
		const read = await service.read(file);
		const status = await service.status();

		expect(saved).toMatchObject({ ok: true, code: 200, data: { size: bytes.length } });
		expect(read).toMatchObject({
			ok: true,
			code: 200,
			data: {
				contentType: BRANDING_ASSETS[file].contentType,
				etag: expect.stringMatching(/^"[\d.]+-32"$/)
			}
		});
		expect(read.ok && read.data.bytes.equals(bytes)).toBe(true);
		expect(status.ok && saved.ok && status.data[file]).toEqual(saved.ok && saved.data);
		expect(await service.version(file)).toBe(saved.ok && saved.data.version);
	});

	it('writes files as 0644 in a 0755 directory regardless of umask', async () => {
		const { dir, service } = await makeService();
		await fs.mkdir(dir, { mode: 0o700 });

		await service.save('logo.png', makeUpload(makeBytes('logo.png')));

		expect((await fs.stat(dir)).mode & 0o777).toBe(0o755);
		expect((await fs.stat(path.join(dir, 'logo.png'))).mode & 0o777).toBe(0o644);
	});

	it('replaces a file without leaving temp files', async () => {
		const { dir, service } = await makeService();
		const next = makeBytes('logo.png', 64, 2);

		await service.save('logo.png', makeUpload(makeBytes('logo.png')));
		await service.save('logo.png', makeUpload(next));

		expect(await listDir(dir)).toEqual(['logo.png']);
		expect((await fs.readFile(path.join(dir, 'logo.png'))).equals(next)).toBe(true);
	});

	it.each(files)('accepts %s at exactly the size cap', async (file) => {
		const { service } = await makeService();

		const result = await service.save(
			file,
			makeUpload(makeBytes(file, BRANDING_ASSETS[file].maxBytes))
		);

		expect(result.code).toBe(200);
	});

	it.each([
		['logo.png', Buffer.alloc(0), 400, 'file is required'],
		[
			'logo.png',
			makeBytes('logo.png', BRANDING_ASSETS['logo.png'].maxBytes + 1),
			413,
			'Logo must be 1 MB or smaller'
		],
		[
			'favicon.ico',
			makeBytes('favicon.ico', BRANDING_ASSETS['favicon.ico'].maxBytes + 1),
			413,
			'Favicon must be 256 KB or smaller'
		],
		['logo.png', makeBytes('favicon.ico'), 422, 'Logo must be a PNG file'],
		['favicon.ico', makeBytes('logo.png'), 422, 'Favicon must be an ICO file'],
		['logo.png', Buffer.from([0x89, 0x50]), 422, 'Logo must be a PNG file'],
		['constructor', makeBytes('logo.png'), 404, 'Unknown branding file'],
		['../x', makeBytes('logo.png'), 404, 'Unknown branding file']
	])('rejects invalid upload %# to %s', async (file, bytes, code, error) => {
		const { dir, service } = await makeService();

		const result = await service.save(file, makeUpload(bytes));

		expect(result).toEqual({ ok: false, error, code });
		expect(await listDir(path.dirname(dir))).toEqual([]);
	});

	it('keeps the previous file when an upload is rejected', async () => {
		const { dir, service } = await makeService();
		const bytes = makeBytes('logo.png');
		await service.save('logo.png', makeUpload(bytes));

		await service.save('logo.png', makeUpload(Buffer.from('not a png')));

		expect(await listDir(dir)).toEqual(['logo.png']);
		expect((await fs.readFile(path.join(dir, 'logo.png'))).equals(bytes)).toBe(true);
	});

	it('returns 500 when the directory cannot be written', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		const dir = path.join(await makeParent(), 'not-a-directory');
		await fs.writeFile(dir, 'x');
		const service = new BrandingService(dir);

		const result = await service.save('logo.png', makeUpload(makeBytes('logo.png')));

		expect(result).toEqual({ ok: false, error: 'Failed to save logo', code: 500 });
		expect(log).toHaveBeenCalled();
	});

	it('returns null from version and 500 elsewhere when the directory is a regular file', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		const dir = path.join(await makeParent(), 'not-a-directory');
		await fs.writeFile(dir, 'x');
		const service = new BrandingService(dir);

		expect(await service.version('logo.png')).toBeNull();
		expect((await service.status()).code).toBe(500);
		expect((await service.read('logo.png')).code).toBe(500);
		expect(log).toHaveBeenCalled();
	});

	it('returns 404 when reading a missing or unknown file', async () => {
		const { service } = await makeService();

		expect((await service.read('logo.png')).code).toBe(404);
		expect((await service.read('constructor')).code).toBe(404);
	});

	it('removes a file and succeeds when it is already absent', async () => {
		const { dir, service } = await makeService();
		await service.save('logo.png', makeUpload(makeBytes('logo.png')));

		const first = await service.remove('logo.png');
		const second = await service.remove('logo.png');

		expect(first).toEqual({ ok: true, data: null, code: 200 });
		expect(second).toEqual({ ok: true, data: null, code: 200 });
		expect(await listDir(dir)).toEqual([]);
	});

	it('refuses to remove an unknown file', async () => {
		const parent = await makeParent();
		await fs.writeFile(path.join(parent, 'x'), 'keep');
		const service = new BrandingService(path.join(parent, 'branding'));

		const result = await service.remove('../x');

		expect(result).toEqual({ ok: false, error: 'Unknown branding file', code: 404 });
		expect(await fs.readFile(path.join(parent, 'x'), 'utf-8')).toBe('keep');
	});
});
