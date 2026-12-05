import type { RequestEvent } from '@sveltejs/kit';
import { renderKeycloakCss } from '$lib/system/branding/brandKeycloakCss';
import { serveBrand } from '$lib/system/branding/brandResponse.server';

export async function GET({ request }: RequestEvent) {
	return serveBrand(request, 'text/css; charset=utf-8', renderKeycloakCss);
}
