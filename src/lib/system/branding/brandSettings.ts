import { BRAND_TOKEN_KEYS, type BrandTokenKey, type BrandTokens } from '@getloom/branding';

export const BRAND_SETTING_PREFIX = 'branding:';

export function brandSettingKey(token: BrandTokenKey): string {
	return `${BRAND_SETTING_PREFIX}${token}`;
}

export function isBrandSettingKey(key: string): boolean {
	return key.startsWith(BRAND_SETTING_PREFIX);
}

/** Settings rows for a token set; null optional tokens become ''. */
export function brandTokensToSettings(tokens: BrandTokens): Record<string, string> {
	return Object.fromEntries(BRAND_TOKEN_KEYS.map((k) => [brandSettingKey(k), tokens[k] ?? '']));
}
