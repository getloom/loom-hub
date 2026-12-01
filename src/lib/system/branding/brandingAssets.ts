export const BRANDING_ASSETS = {
	'logo.png': {
		label: 'Logo',
		contentType: 'image/png',
		accept: '.png,image/png',
		maxBytes: 1024 * 1024,
		maxLabel: '1 MB',
		signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
	},
	'favicon.ico': {
		label: 'Favicon',
		contentType: 'image/x-icon',
		accept: '.ico,image/x-icon,image/vnd.microsoft.icon',
		maxBytes: 256 * 1024,
		maxLabel: '256 KB',
		signature: [0x00, 0x00, 0x01, 0x00]
	}
} as const;

export type BrandingFile = keyof typeof BRANDING_ASSETS;

export interface BrandingAssetStatus {
	version: number;
	size: number;
}

export type BrandingStatus = Record<BrandingFile, BrandingAssetStatus | null>;

// Object.hasOwn, so names such as "constructor" are rejected.
export function isBrandingFile(name: string): name is BrandingFile {
	return Object.hasOwn(BRANDING_ASSETS, name);
}
