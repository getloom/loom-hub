import type { RequestEvent } from '@sveltejs/kit';
import { DEFAULT_ASSETS } from '$lib/system/branding/defaultAssets.server';
import { isBrandingFile } from '$lib/system/branding/brandingAssets';
import { BrandingService } from '$lib/system/branding/brandingService.server';

export async function GET({ params }: RequestEvent) {
	const file = params.file!;
	if (!isBrandingFile(file)) {
		return new Response(null, { status: 404 });
	}

	const result = await new BrandingService().read(file);
	if (!result.ok && result.code !== 404) {
		return new Response(null, { status: result.code });
	}

	const { bytes, contentType, etag } = result.ok ? result.data : DEFAULT_ASSETS[file];
	return new Response(new Uint8Array(bytes), {
		headers: {
			'Content-Type': contentType,
			'Content-Length': String(bytes.length),
			'Cache-Control': 'no-cache',
			ETag: etag
		}
	});
}
