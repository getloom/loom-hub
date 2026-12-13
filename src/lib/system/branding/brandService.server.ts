import { getSql } from '$lib/db/postgres.server';
import { SettingsRepo } from '$lib/system/settings/settingsRepo';
import type { Error, Result } from './brandingService.server';
import {
	deriveBrand,
	BRAND_SCHEMA_VERSION,
	BRAND_TOKEN_KEYS,
	DEFAULT_BRAND_TOKENS,
	validateBrandTokens,
	type BrandDocument,
	type BrandFieldErrors
} from '@getloom/branding';
import { BRAND_SETTING_PREFIX, brandSettingKey, brandTokensToSettings } from './brandSettings';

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

export class BrandService {
	constructor(private readonly repo: SettingsRepo = new SettingsRepo(getSql())) {}

	/** Builds the brand from the branding:* settings rows. Missing rows fall back to defaults. */
	async get(): Promise<Result<BrandRead> | Error> {
		let rows;
		try {
			rows = await this.repo.findByPrefix(BRAND_SETTING_PREFIX);
		} catch (error) {
			log.error('Error reading brand settings:', error);
			return { ok: false, error: 'Failed to read brand', code: 500 };
		}

		const values = new Map(rows.map((row) => [row.key, row.value]));
		const input = Object.fromEntries(
			BRAND_TOKEN_KEYS.map((key) => [
				key,
				values.get(brandSettingKey(key)) ?? DEFAULT_BRAND_TOKENS[key]
			])
		);
		const validation = validateBrandTokens(input);
		if (!validation.ok) {
			log.error('Brand settings are invalid:', validation.fields);
			return { ok: false, error: 'Brand settings are invalid', code: 500 };
		}

		const version = Math.max(
			0,
			...rows.map((row) => new Date(row.updated_at ?? row.created_at).getTime())
		);
		const doc: BrandDocument = {
			schemaVersion: BRAND_SCHEMA_VERSION,
			updatedAt: new Date(version).toISOString(),
			tokens: validation.tokens,
			derived: deriveBrand(validation.tokens)
		};
		return { ok: true, data: { doc, etag: `"${version}"`, version }, code: 200 };
	}

	/** Validates, then writes all brand rows in one statement. 422 with field errors on invalid input. */
	async save(input: unknown): Promise<Result<BrandRead> | Error | Invalid> {
		const validation = validateBrandTokens(input);
		if (!validation.ok) {
			return { ok: false, error: 'Invalid brand', fields: validation.fields, code: 422 };
		}

		try {
			await this.repo.upsertMany(brandTokensToSettings(validation.tokens));
		} catch (error) {
			log.error('Error saving brand settings:', error);
			return { ok: false, error: 'Failed to save brand', code: 500 };
		}
		return this.get();
	}

	/** Restores the default brand. */
	async reset(): Promise<Result<null> | Error> {
		try {
			await this.repo.upsertMany(brandTokensToSettings(DEFAULT_BRAND_TOKENS));
			return { ok: true, data: null, code: 200 };
		} catch (error) {
			log.error('Error resetting brand settings:', error);
			return { ok: false, error: 'Failed to reset brand', code: 500 };
		}
	}

	/** Never throws: the root layout calls this on every page. null when unreadable. */
	async summary(): Promise<BrandSummary | null> {
		try {
			const result = await this.get();
			if (!result.ok) {
				log.error(`Brand summary unavailable: ${result.error}`);
				return null;
			}
			return { name: result.data.doc.tokens.name, version: result.data.version };
		} catch (error) {
			log.error('Error reading brand summary:', error);
			return null;
		}
	}
}
