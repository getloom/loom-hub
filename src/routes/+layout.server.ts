import { ADMIN_ROLES, hasAnyRole } from '$lib/system/auth/roles.server';
import { BrandingService } from '$lib/system/branding/brandingService.server';
import { BrandService } from '$lib/system/branding/brandService.server';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	// Neither call throws: both fall back to null.
	const [logoVersion, brand] = await Promise.all([
		new BrandingService().version('logo.png'),
		new BrandService().summary()
	]);
	return {
		isAuthenticated: !!locals.keycloakSubject,
		isAdmin: hasAnyRole(locals.roles, ADMIN_ROLES),
		logoVersion,
		brand
	};
};
