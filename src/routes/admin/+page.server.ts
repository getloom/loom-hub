import { error } from '@sveltejs/kit';
import { requireRole, ADMIN_ROLES } from '$lib/system/auth/roles.server';
import type { InvitationWithUsernames } from '$lib/system/invitations/invitationsService';
import type { Setting } from '$lib/system/settings/settingsService';
import type { BrandingStatus } from '$lib/system/branding/brandingAssets';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, fetch }) => {
	requireRole(locals, ADMIN_ROLES);

	const [invitationsResponse, settingsResponse, brandingResponse] = await Promise.all([
		fetch('/api/admin'),
		fetch('/api/admin/settings'),
		fetch('/api/admin/branding')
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

	return {
		title: 'Admin',
		invitations: invitationsBody as InvitationWithUsernames[],
		settings: settingsBody as Setting[],
		branding: brandingBody as BrandingStatus
	};
};
