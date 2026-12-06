import type { RequestEvent } from '@sveltejs/kit';
import { BrandingService } from '$lib/system/branding/brandingService.server';

const DEFAULT_ASSETS = new Map([
	['favicon.ico', '/favicon.png'],
	['logo.png', '/logo.png']
]);

export async function GET({ params }: RequestEvent) {
	const result = await new BrandingService().read(params.file!);

	if (!result.ok) {
		const fallback = DEFAULT_ASSETS.get(params.file!);
		if (fallback && result.code === 404) {
			return new Response(null, {
				status: 307,
				headers: { Location: fallback, 'Cache-Control': 'no-cache' }
			});
		}
		return new Response(null, { status: result.code });
	}

	const { bytes, contentType, etag } = result.data;
	return new Response(new Uint8Array(bytes), {
		headers: {
			'Content-Type': contentType,
			'Content-Length': String(bytes.length),
			'Cache-Control': 'no-cache',
			ETag: etag
		}
	});
}
