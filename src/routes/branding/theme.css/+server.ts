import type { RequestEvent } from '@sveltejs/kit';
import { renderThemeCss } from '$lib/system/branding/brandCss';
import { serveBrand } from '$lib/system/branding/brandResponse.server';

export async function GET({ request }: RequestEvent) {
	return serveBrand(request, 'text/css; charset=utf-8', renderThemeCss);
}
