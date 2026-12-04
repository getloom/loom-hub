import type { BrandDocument } from './brandTokens';
import { BrandService } from './brandService.server';

/**
 * Serves a public view of brand.json: 404 when there is none, 304 when the
 * client's If-None-Match matches, otherwise the rendered body.
 */
export async function serveBrand(
	request: Request,
	contentType: string,
	render: (doc: BrandDocument) => string,
	extraHeaders: Record<string, string> = {}
): Promise<Response> {
	const result = await new BrandService().get();
	if (!result.ok) {
		return new Response(null, { status: result.code });
	}
	if (!result.data) {
		return new Response(null, { status: 404 });
	}

	const { doc, etag } = result.data;
	const headers = { 'Cache-Control': 'no-cache', ETag: etag, ...extraHeaders };
	if (request.headers.get('If-None-Match') === etag) {
		return new Response(null, { status: 304, headers });
	}
	return new Response(render(doc), {
		headers: { 'Content-Type': contentType, ...headers }
	});
}
