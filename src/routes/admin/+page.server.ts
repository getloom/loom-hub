import { error } from '@sveltejs/kit';
import { requireRole, ADMIN_ROLES } from '$lib/system/auth/roles.server';
import type { InvitationWithUsernames } from '$lib/system/invitations/invitationsService';
import type { Setting } from '$lib/system/settings/settingsService';
import type { BrandingStatus } from '$lib/system/branding/brandingAssets';
import type { BrandDocument } from '$lib/system/branding/brandTokens';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, fetch }) => {
	requireRole(locals, ADMIN_ROLES);

	const [invitationsResponse, settingsResponse, brandingResponse, brandResponse] =
		await Promise.all([
			fetch('/api/admin'),
			fetch('/api/admin/settings'),
			fetch('/api/admin/branding'),
			fetch('/api/admin/branding/brand.json')
		]);

	const invitationsBody = await invitationsResponse.json();
	if (!invitationsResponse.ok) {
		error(invitationsResponse.status, invitationsBody as string);
	}

	const settingsBody = await settingsResponse.json();
	if (!settingsResponse.ok) {
		error(settingsResponse.status, settingsBody as string);
	}

	const brandingBody = await brandingResponse.json();
	if (!brandingResponse.ok) {
		error(brandingResponse.status, brandingBody as string);
	}

	// Not fatal: a hand-edited, invalid brand.json must not lock admins out of the form
	// that can overwrite or reset it.
	const brandBody = await brandResponse.json().catch(() => null);
	const brand = brandResponse.ok ? (brandBody as BrandDocument | null) : null;
	const brandError = brandResponse.ok
		? null
		: typeof brandBody === 'string'
			? brandBody
			: 'Failed to read brand';

	return {
		title: 'Admin',
		invitations: invitationsBody as InvitationWithUsernames[],
		settings: settingsBody as Setting[],
		branding: brandingBody as BrandingStatus,
		brand,
		brandError
	};
};
