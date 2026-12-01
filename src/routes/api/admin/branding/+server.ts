import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { BrandingService } from '$lib/system/branding/brandingService.server';
import { requireRole, ADMIN_ROLES } from '$lib/system/auth/roles.server';

export async function GET({ locals }: RequestEvent) {
	requireRole(locals, ADMIN_ROLES);

	const result = await new BrandingService().status();
	return json(result.ok ? result.data : result.error, { status: result.code });
}
