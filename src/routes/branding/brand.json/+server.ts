import type { RequestEvent } from '@sveltejs/kit';
import { serveBrand } from '$lib/system/branding/brandResponse.server';

export async function GET({ request }: RequestEvent) {
	return serveBrand(
		request,
		'application/json; charset=utf-8',
		(doc) => JSON.stringify(doc, null, '\t'),
		// Public data; lets browser-side adapters on other subdomains fetch it.
		{ 'Access-Control-Allow-Origin': '*' }
	);
}
