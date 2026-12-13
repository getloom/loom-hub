import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import sinon from 'sinon';
import type { SettingsRepo } from '$lib/system/settings/settingsRepo';
import type { Setting } from '$lib/system/settings/settingsService';
import { BrandService } from './brandService.server';
import { deriveBrand, DEFAULT_BRAND_TOKENS } from '@getloom/branding';
import { brandTokensToSettings } from './brandSettings';

const t0 = new Date('2026-12-01T00:00:00.000Z');
const t1 = new Date('2026-12-03T21:00:00.000Z');

function rowsFor(values: Record<string, string>, updated: Date | null = null): Setting[] {
	return Object.entries(values).map(([key, value]) => ({
		key,
		value,
		created_at: t0,
		updated_at: updated
	}));
}

describe('BrandService', () => {
	let repo: { findByPrefix: sinon.SinonStub; upsertMany: sinon.SinonStub };
	let service: BrandService;

	beforeEach(() => {
		repo = { findByPrefix: sinon.stub(), upsertMany: sinon.stub().resolves([]) };
		service = new BrandService(repo as unknown as SettingsRepo);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('falls back to defaults when rows are missing', async () => {
		repo.findByPrefix.resolves([]);

		const result = await service.get();

		if (!result.ok) throw new Error('expected a brand');
		expect(result.data.doc.tokens).toEqual(DEFAULT_BRAND_TOKENS);
		expect(result.data.version).toBe(0);
		expect(result.data.etag).toBe('"0"');
	});

	it('maps empty-string rows to null tokens', async () => {
		repo.findByPrefix.resolves(
			rowsFor({ ...brandTokensToSettings(DEFAULT_BRAND_TOKENS), 'branding:name': 'Acme' })
		);

		const result = await service.get();

		if (!result.ok) throw new Error('expected a brand');
		const tokens = { ...DEFAULT_BRAND_TOKENS, name: 'Acme' };
		expect(result.data.doc.tokens).toEqual(tokens);
		expect(result.data.doc.derived).toEqual(deriveBrand(tokens));
	});

	it('derives version, etag and updatedAt from the newest updated_at ?? created_at', async () => {
		const rows = rowsFor(brandTokensToSettings(DEFAULT_BRAND_TOKENS));
		repo.findByPrefix.resolves(rows);
		const before = await service.get();

		rows[2].updated_at = t1;
		const after = await service.get();

		if (!before.ok || !after.ok) throw new Error('expected a brand');
		expect(before.data.version).toBe(t0.getTime());
		expect(before.data.doc.updatedAt).toBe(t0.toISOString());
		expect(after.data.version).toBe(t1.getTime());
		expect(after.data.etag).toBe(`"${t1.getTime()}"`);
		expect(after.data.doc.updatedAt).toBe(t1.toISOString());
		expect(after.data.etag).not.toBe(before.data.etag);
	});

	it('saves a normalized brand with all 10 keys in one upsert', async () => {
		repo.findByPrefix.resolves(rowsFor(brandTokensToSettings(DEFAULT_BRAND_TOKENS), t1));

		const result = await service.save({ name: ' Quiche Pizza ', primary: '#0F766E', accent: '' });

		expect(repo.upsertMany.calledOnce).toBe(true);
		const entries = repo.upsertMany.firstCall.args[0];
		expect(Object.keys(entries)).toHaveLength(10);
		expect(entries['branding:name']).toBe('Quiche Pizza');
		expect(entries['branding:primary']).toBe('#0f766e');
		expect(entries['branding:accent']).toBe('');
		expect(result.ok).toBe(true);
	});

	it('returns 422 with field errors and writes nothing for invalid input', async () => {
		const result = await service.save({ name: '', primary: '#abc' });

		expect(result).toEqual({
			ok: false,
			error: 'Invalid brand',
			fields: {
				name: 'Name is required',
				primary: 'Primary color must be a hex color like #8200db'
			},
			code: 422
		});
		expect(repo.upsertMany.called).toBe(false);
	});

	it('reset upserts the defaults', async () => {
		expect(await service.reset()).toEqual({ ok: true, data: null, code: 200 });
		expect(repo.upsertMany.firstCall.args[0]).toEqual(brandTokensToSettings(DEFAULT_BRAND_TOKENS));
	});

	it('returns 500 when stored values are invalid', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		repo.findByPrefix.resolves(rowsFor({ 'branding:primary': 'red' }));

		expect(await service.get()).toEqual({
			ok: false,
			error: 'Brand settings are invalid',
			code: 500
		});
		expect(await service.summary()).toBeNull();
		expect(log).toHaveBeenCalled();
	});

	it('returns 500 on repo failures and summary never throws', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		repo.findByPrefix.rejects(new Error('db down'));
		repo.upsertMany.rejects(new Error('db down'));

		expect(await service.get()).toEqual({ ok: false, error: 'Failed to read brand', code: 500 });
		expect(await service.save(DEFAULT_BRAND_TOKENS)).toEqual({
			ok: false,
			error: 'Failed to save brand',
			code: 500
		});
		expect(await service.reset()).toEqual({ ok: false, error: 'Failed to reset brand', code: 500 });
		expect(await service.summary()).toBeNull();
		expect(log).toHaveBeenCalled();
	});

	it('summarizes the name and version', async () => {
		repo.findByPrefix.resolves(
			rowsFor({ ...brandTokensToSettings(DEFAULT_BRAND_TOKENS), 'branding:name': 'Quiche' }, t1)
		);

		expect(await service.summary()).toEqual({ name: 'Quiche', version: t1.getTime() });
	});
});
