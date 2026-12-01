import type { RequestEvent } from '@sveltejs/kit';
import { BrandingService } from '$lib/system/branding/brandingService.server';

export async function GET({ params }: RequestEvent) {
	const result = await new BrandingService().read(params.file!);

	if (!result.ok) {
		if (params.file === 'favicon.ico' && result.code === 404) {
			return new Response(null, {
				status: 307,
				headers: { Location: '/favicon.png', 'Cache-Control': 'no-cache' }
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
