import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { SettingsService } from '$lib/system/settings/settingsService.server';
import { isBrandSettingKey } from '$lib/system/branding/brandSettings';
import { requireRole, ADMIN_ROLES } from '$lib/system/auth/roles.server';

export async function GET({ locals }: RequestEvent) {
	requireRole(locals, ADMIN_ROLES);

	const result = await new SettingsService().listSettings();

	if (result.ok) {
		const { data, code } = result;
		return json(
			data.filter((s) => !isBrandSettingKey(s.key)),
			{ status: code }
		);
	} else {
		const { error, code } = result;
		return json(error, { status: code });
	}
}
