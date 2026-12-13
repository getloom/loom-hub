import type { BrandDerived, BrandTokens } from './brandTokens.js';

type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
	const value = parseInt(hex.slice(1), 16);
	return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

export function rgbToHex(rgb: Rgb): string {
	return (
		'#' +
		rgb
			.map((channel) =>
				Math.max(0, Math.min(255, Math.round(channel)))
					.toString(16)
					.padStart(2, '0')
			)
			.join('')
	);
}

/** sRGB mix toward black: amount 0..1 */
export function shade(hex: string, amount: number): string {
	const [r, g, b] = hexToRgb(hex);
	const keep = 1 - Math.max(0, Math.min(1, amount));
	return rgbToHex([r * keep, g * keep, b * keep]);
}

function relativeLuminance(hex: string): number {
	const [r, g, b] = hexToRgb(hex).map((channel) => {
		const c = channel / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x relative luminance contrast; returns '#ffffff' or '#000000', preferring white on ties */
export function contrastText(hex: string): string {
	const l = relativeLuminance(hex);
	const withWhite = 1.05 / (l + 0.05);
	const withBlack = (l + 0.05) / 0.05;
	return withWhite >= withBlack ? '#ffffff' : '#000000';
}

function rgbString(hex: string): string {
	return hexToRgb(hex).join(' ');
}

export function deriveBrand(tokens: BrandTokens): BrandDerived {
	const primaryDark = tokens.primaryDark ?? tokens.primary;
	return {
		primaryDark,
		primaryRgb: rgbString(tokens.primary),
		primaryDarkRgb: rgbString(primaryDark),
		primaryShades: {
			dark: shade(tokens.primary, 0.15),
			darker: shade(tokens.primary, 0.3),
			darkest: shade(tokens.primary, 0.45)
		},
		primaryContent: contrastText(tokens.primary),
		primaryDarkContent: contrastText(primaryDark),
		accentContent: tokens.accent ? contrastText(tokens.accent) : null
	};
}
