import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { InvitationWithUsernames } from '$lib/system/invitations/invitationsService';
import type { Setting } from '$lib/system/settings/settingsService';
import type { BrandingStatus } from '$lib/system/branding/brandingAssets';
import { DEFAULT_BRAND_TOKENS, type BrandDocument } from '$lib/system/branding/brandTokens';
import { deriveBrand } from '$lib/system/branding/brandDerive';
import type { PageServerLoad } from './$types';

const { load } = await import('./+page.server');

function loadEvent(
	roles: string[] | undefined,
	fetch: ReturnType<typeof vi.fn>
): Parameters<PageServerLoad>[0] {
	return { locals: { roles }, fetch } as unknown as Parameters<PageServerLoad>[0];
}

function mockFetchImpl(
	responses: Record<string, { ok: boolean; status?: number; body: unknown }>
): ReturnType<typeof vi.fn> {
	return vi.fn((url: string) => {
		const response = responses[url] ?? { ok: true, body: null };
		return Promise.resolve({
			ok: response.ok,
			status: response.status ?? (response.ok ? 200 : 500),
			json: async () => response.body
		});
	});
}

describe('/admin load', () => {
	const invitation: InvitationWithUsernames = {
		invite_id: 1,
		invite_code: 'abc123',
		created_by: 'user-sub',
		status: 'pending',
		max_uses: 1,
		use_count: 0,
		limit_exempt: false,
		expires_at: new Date('2026-11-19'),
		created_at: new Date(),
		updated_at: null,
		created_by_username: 'alice',
		redemptions: []
	};

	const setting: Setting = {
		key: 'invite_count_limit',
		value: '2',
		created_at: new Date(),
		updated_at: null
	};

	const branding: BrandingStatus = {
		'logo.png': { version: 1, size: 3 },
		'favicon.ico': null
	};

	const brand: BrandDocument = {
		schemaVersion: 1,
		updatedAt: '2026-12-03T21:00:00.000Z',
		tokens: DEFAULT_BRAND_TOKENS,
		derived: deriveBrand(DEFAULT_BRAND_TOKENS)
	};

	let fetchMock: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		fetchMock = vi.fn();
	});

	it('throws a 403 without calling fetch when the user lacks an admin role', async () => {
		await expect(load(loadEvent(['member'], fetchMock))).rejects.toMatchObject({ status: 403 });

		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('returns invitations, settings and branding when authorized', async () => {
		fetchMock = mockFetchImpl({
			'/api/admin': { ok: true, body: [invitation] },
			'/api/admin/settings': { ok: true, body: [setting] },
			'/api/admin/branding': { ok: true, body: branding },
			'/api/admin/branding/brand.json': { ok: true, body: brand }
		});

		const result = await load(loadEvent(['founder'], fetchMock));

		expect(result).toEqual({
			title: 'Admin',
			invitations: [invitation],
			settings: [setting],
			branding,
			brand,
			brandError: null
		});
		expect(fetchMock).toHaveBeenCalledWith('/api/admin');
		expect(fetchMock).toHaveBeenCalledWith('/api/admin/settings');
		expect(fetchMock).toHaveBeenCalledWith('/api/admin/branding');
		expect(fetchMock).toHaveBeenCalledWith('/api/admin/branding/brand.json');
	});

	it('returns a null brand when none is saved', async () => {
		fetchMock = mockFetchImpl({
			'/api/admin': { ok: true, body: [invitation] },
			'/api/admin/settings': { ok: true, body: [setting] },
			'/api/admin/branding': { ok: true, body: branding },
			'/api/admin/branding/brand.json': { ok: true, body: null }
		});

		const result = await load(loadEvent(['founder'], fetchMock));

		expect(result).toMatchObject({ brand: null, brandError: null });
	});

	it('returns the brand fetch error instead of failing the page', async () => {
		fetchMock = mockFetchImpl({
			'/api/admin': { ok: true, body: [invitation] },
			'/api/admin/settings': { ok: true, body: [setting] },
			'/api/admin/branding': { ok: true, body: branding },
			'/api/admin/branding/brand.json': { ok: false, status: 500, body: 'Brand file is invalid' }
		});

		const result = await load(loadEvent(['leader'], fetchMock));

		expect(result).toMatchObject({ brand: null, brandError: 'Brand file is invalid' });
	});

	it('throws a SvelteKit error with the upstream status when the invitations fetch is not ok', async () => {
		fetchMock = mockFetchImpl({
			'/api/admin': { ok: false, status: 500, body: 'Failed to list all invitations' },
			'/api/admin/settings': { ok: true, body: [setting] },
			'/api/admin/branding': { ok: true, body: branding }
		});

		await expect(load(loadEvent(['leader'], fetchMock))).rejects.toMatchObject({
			status: 500,
			body: { message: 'Failed to list all invitations' }
		});
	});

	it('throws a SvelteKit error with the upstream status when the settings fetch is not ok', async () => {
		fetchMock = mockFetchImpl({
			'/api/admin': { ok: true, body: [invitation] },
			'/api/admin/settings': { ok: false, status: 500, body: 'Failed to list settings' },
			'/api/admin/branding': { ok: true, body: branding }
		});

		await expect(load(loadEvent(['leader'], fetchMock))).rejects.toMatchObject({
			status: 500,
			body: { message: 'Failed to list settings' }
		});
	});

	it('throws a SvelteKit error with the upstream status when the branding fetch is not ok', async () => {
		fetchMock = mockFetchImpl({
			'/api/admin': { ok: true, body: [invitation] },
			'/api/admin/settings': { ok: true, body: [setting] },
			'/api/admin/branding': { ok: false, status: 500, body: 'Failed to read branding status' }
		});

		await expect(load(loadEvent(['leader'], fetchMock))).rejects.toMatchObject({
			status: 500,
			body: { message: 'Failed to read branding status' }
		});
	});
});
