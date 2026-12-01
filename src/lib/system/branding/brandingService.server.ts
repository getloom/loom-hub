import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
	BRANDING_ASSETS,
	isBrandingFile,
	type BrandingAssetStatus,
	type BrandingFile,
	type BrandingStatus
} from './brandingAssets';
import { brandingUploadPath } from './brandingConfig.server';

export interface Result<T> {
	ok: true;
	data: T;
	code: number;
}

export interface Error {
	ok: false;
	error: string;
	code: number;
}

export interface BrandingContent {
	bytes: Buffer;
	contentType: string;
	etag: string;
}

//TODO replace with a proper logger system
const log = console;

const UNKNOWN_FILE: Error = { ok: false, error: 'Unknown branding file', code: 404 };

function isMissing(error: unknown): boolean {
	return (error as NodeJS.ErrnoException).code === 'ENOENT';
}

function toAssetStatus(stats: { mtimeMs: number; size: number }): BrandingAssetStatus {
	return { version: Math.floor(stats.mtimeMs), size: stats.size };
}

export class BrandingService {
	constructor(private readonly dir: string = brandingUploadPath) {}

	async status(): Promise<Result<BrandingStatus> | Error> {
		try {
			const [logo, favicon] = await Promise.all([
				this.statAsset('logo.png'),
				this.statAsset('favicon.ico')
			]);
			return { ok: true, data: { 'logo.png': logo, 'favicon.ico': favicon }, code: 200 };
		} catch (error) {
			log.error('Error reading branding status:', error);
			return { ok: false, error: 'Failed to read branding status', code: 500 };
		}
	}

	// Never throws: the root layout calls this on every page.
	async version(file: BrandingFile): Promise<number | null> {
		try {
			return (await this.statAsset(file))?.version ?? null;
		} catch (error) {
			log.error(`Error reading branding version of ${file}:`, error);
			return null;
		}
	}

	async read(file: string): Promise<Result<BrandingContent> | Error> {
		if (!isBrandingFile(file)) {
			return UNKNOWN_FILE;
		}
		const { label, contentType } = BRANDING_ASSETS[file];

		try {
			// One handle, so the ETag and the bytes describe the same file.
			const handle = await fs.open(path.join(this.dir, file));
			try {
				const { mtimeMs, size } = await handle.stat();
				const bytes = await handle.readFile();
				return {
					ok: true,
					data: { bytes, contentType, etag: `"${mtimeMs}-${size}"` },
					code: 200
				};
			} finally {
				await handle.close();
			}
		} catch (error) {
			if (isMissing(error)) {
				return { ok: false, error: `${label} not found`, code: 404 };
			}
			log.error(`Error reading ${file}:`, error);
			return { ok: false, error: `Failed to read ${label.toLowerCase()}`, code: 500 };
		}
	}

	async save(file: string, upload: File): Promise<Result<BrandingAssetStatus> | Error> {
		if (!isBrandingFile(file)) {
			return UNKNOWN_FILE;
		}
		const { label, maxBytes, maxLabel, signature } = BRANDING_ASSETS[file];

		if (upload.size === 0) {
			return { ok: false, error: 'file is required', code: 400 };
		}
		if (upload.size > maxBytes) {
			return { ok: false, error: `${label} must be ${maxLabel} or smaller`, code: 413 };
		}

		try {
			const bytes = Buffer.from(await upload.arrayBuffer());
			if (!bytes.subarray(0, signature.length).equals(Buffer.from(signature))) {
				const format = path.extname(file).slice(1).toUpperCase();
				const article = format === 'ICO' ? 'an' : 'a';
				return { ok: false, error: `${label} must be ${article} ${format} file`, code: 422 };
			}

			// Write to a temp file and rename, so readers never see a partial file.
			// The directory itself is never removed or renamed: it may be a mount point.
			await fs.mkdir(this.dir, { recursive: true });
			await fs.chmod(this.dir, 0o755); // nginx and other readers; independent of umask
			const target = path.join(this.dir, file);
			const temp = path.join(this.dir, `.${file}.${randomUUID()}.tmp`);
			try {
				await fs.writeFile(temp, bytes);
				await fs.chmod(temp, 0o644);
				await fs.rename(temp, target);
			} finally {
				await fs.rm(temp, { force: true });
			}

			return { ok: true, data: toAssetStatus(await fs.stat(target)), code: 200 };
		} catch (error) {
			log.error(`Error saving ${file}:`, error);
			return { ok: false, error: `Failed to save ${label.toLowerCase()}`, code: 500 };
		}
	}

	async remove(file: string): Promise<Result<null> | Error> {
		if (!isBrandingFile(file)) {
			return UNKNOWN_FILE;
		}

		try {
			await fs.rm(path.join(this.dir, file), { force: true });
			return { ok: true, data: null, code: 200 };
		} catch (error) {
			const label = BRANDING_ASSETS[file].label.toLowerCase();
			log.error(`Error removing ${file}:`, error);
			return { ok: false, error: `Failed to reset ${label}`, code: 500 };
		}
	}

	private async statAsset(file: BrandingFile): Promise<BrandingAssetStatus | null> {
		try {
			return toAssetStatus(await fs.stat(path.join(this.dir, file)));
		} catch (error) {
			if (isMissing(error)) {
				return null;
			}
			throw error;
		}
	}
}
