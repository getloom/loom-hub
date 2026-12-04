import fs from 'node:fs/promises';
import path from 'node:path';
import { brandingUploadPath } from './brandingConfig.server';
import { writeFileAtomic } from './brandingFs.server';
import type { Error, Result } from './brandingService.server';
import { deriveBrand } from './brandDerive';
import {
	BRAND_SCHEMA_VERSION,
	validateBrandTokens,
	type BrandDocument,
	type BrandFieldErrors
} from './brandTokens';

export const BRAND_FILE = 'brand.json';

export interface BrandRead {
	doc: BrandDocument;
	etag: string;
	version: number;
}

export interface BrandSummary {
	name: string;
	version: number;
}

export interface Invalid {
	ok: false;
	error: 'Invalid brand';
	fields: BrandFieldErrors;
	code: 422;
}

//TODO replace with a proper logger system
const log = console;

const INVALID_FILE: Error = { ok: false, error: 'Brand file is invalid', code: 500 };

function isMissing(error: unknown): boolean {
	return (error as NodeJS.ErrnoException).code === 'ENOENT';
}

export class BrandService {
	constructor(
		private readonly dir: string = brandingUploadPath,
		private readonly now = () => new Date()
	) {}

	/** 200 with null when no brand.json exists. */
	async get(): Promise<Result<BrandRead | null> | Error> {
		let text: string;
		let etag: string;
		let version: number;
		try {
			// One handle, so the ETag and the contents describe the same file.
			const handle = await fs.open(path.join(this.dir, BRAND_FILE));
			try {
				const { mtimeMs, size } = await handle.stat();
				text = await handle.readFile('utf8');
				etag = `"${mtimeMs}-${size}"`;
				version = Math.floor(mtimeMs);
			} finally {
				await handle.close();
			}
		} catch (error) {
			if (isMissing(error)) {
				return { ok: true, data: null, code: 200 };
			}
			log.error(`Error reading ${BRAND_FILE}:`, error);
			return { ok: false, error: 'Failed to read brand', code: 500 };
		}

		let parsed: unknown;
		try {
			parsed = JSON.parse(text);
		} catch (error) {
			log.error(`${BRAND_FILE} is not valid JSON:`, error);
			return INVALID_FILE;
		}

		const stored = parsed as Partial<BrandDocument> | null;
		if (
			typeof stored !== 'object' ||
			stored === null ||
			stored.schemaVersion !== BRAND_SCHEMA_VERSION ||
			typeof stored.updatedAt !== 'string'
		) {
			log.error(`${BRAND_FILE} has an unsupported shape or schemaVersion`);
			return INVALID_FILE;
		}
		const validation = validateBrandTokens(stored.tokens);
		if (!validation.ok) {
			log.error(`${BRAND_FILE} has invalid tokens:`, validation.fields);
			return INVALID_FILE;
		}

		// derived is recomputed, never trusted from disk, so older files pick up derivation fixes.
		const doc: BrandDocument = {
			schemaVersion: BRAND_SCHEMA_VERSION,
			updatedAt: stored.updatedAt,
			tokens: validation.tokens,
			derived: deriveBrand(validation.tokens)
		};
		return { ok: true, data: { doc, etag, version }, code: 200 };
	}

	/** Validates, derives, writes. 422 with field errors on invalid input. */
	async save(input: unknown): Promise<Result<BrandRead> | Error | Invalid> {
		const validation = validateBrandTokens(input);
		if (!validation.ok) {
			return { ok: false, error: 'Invalid brand', fields: validation.fields, code: 422 };
		}

		const doc: BrandDocument = {
			schemaVersion: BRAND_SCHEMA_VERSION,
			updatedAt: this.now().toISOString(),
			tokens: validation.tokens,
			derived: deriveBrand(validation.tokens)
		};

		try {
			await writeFileAtomic(this.dir, BRAND_FILE, JSON.stringify(doc, null, '\t') + '\n');
		} catch (error) {
			log.error(`Error saving ${BRAND_FILE}:`, error);
			return { ok: false, error: 'Failed to save brand', code: 500 };
		}

		const read = await this.get();
		if (!read.ok) return read;
		if (!read.data) return { ok: false, error: 'Failed to save brand', code: 500 };
		return { ok: true, data: read.data, code: 200 };
	}

	async remove(): Promise<Result<null> | Error> {
		try {
			await fs.rm(path.join(this.dir, BRAND_FILE), { force: true });
			return { ok: true, data: null, code: 200 };
		} catch (error) {
			log.error(`Error removing ${BRAND_FILE}:`, error);
			return { ok: false, error: 'Failed to reset brand', code: 500 };
		}
	}

	/** Never throws: the root layout calls this on every page. null when missing or unreadable. */
	async summary(): Promise<BrandSummary | null> {
		try {
			const result = await this.get();
			if (!result.ok) {
				log.error(`Brand summary unavailable: ${result.error}`);
				return null;
			}
			if (!result.data) return null;
			return { name: result.data.doc.tokens.name, version: result.data.version };
		} catch (error) {
			log.error('Error reading brand summary:', error);
			return null;
		}
	}
}
