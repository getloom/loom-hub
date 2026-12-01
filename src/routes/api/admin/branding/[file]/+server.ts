import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { BrandingService } from '$lib/system/branding/brandingService.server';
import { requireRole, ADMIN_ROLES } from '$lib/system/auth/roles.server';

export async function PUT({ params, request, locals }: RequestEvent) {
	requireRole(locals, ADMIN_ROLES);

	const upload = (await request.formData()).get('file');
	if (!(upload instanceof File)) {
		return json('file is required', { status: 400 });
	}

	const result = await new BrandingService().save(params.file!, upload);
	return json(result.ok ? result.data : result.error, { status: result.code });
}

export async function DELETE({ params, locals }: RequestEvent) {
	requireRole(locals, ADMIN_ROLES);

	const result = await new BrandingService().remove(params.file!);
	return json(result.ok ? result.data : result.error, { status: result.code });
}
