import { createHash } from 'node:crypto';
import faviconUrl from './defaults/favicon.ico?inline';
import logoUrl from './defaults/logo.png?inline';
import { BRANDING_ASSETS, type BrandingFile } from './brandingAssets';
import type { BrandingContent } from './brandingService.server';

// ?inline bundles the bytes into the server build, so nothing is read from disk at runtime.
function fromDataUrl(file: BrandingFile, url: string): BrandingContent {
	const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
	const etag = `"${createHash('sha1').update(bytes).digest('base64url')}"`;
	return { bytes, contentType: BRANDING_ASSETS[file].contentType, etag };
}

export const DEFAULT_ASSETS: Record<BrandingFile, BrandingContent> = {
	'logo.png': fromDataUrl('logo.png', logoUrl),
	'favicon.ico': fromDataUrl('favicon.ico', faviconUrl)
};
