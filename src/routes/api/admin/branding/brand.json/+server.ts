import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { BrandService } from '$lib/system/branding/brandService.server';
import { requireRole, ADMIN_ROLES } from '$lib/system/auth/roles.server';

export async function GET({ locals }: RequestEvent) {
	requireRole(locals, ADMIN_ROLES);

	const result = await new BrandService().get();
	return json(result.ok ? (result.data?.doc ?? null) : result.error, { status: result.code });
}

// The body is the bare tokens object (BrandTokens), not a whole BrandDocument.
export async function PUT({ request, locals }: RequestEvent) {
	requireRole(locals, ADMIN_ROLES);

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json('Body must be JSON', { status: 400 });
	}

	const result = await new BrandService().save(body);
	if (result.ok) {
		return json(result.data.doc, { status: 200 });
	}
	if ('fields' in result) {
		return json({ error: result.error, fields: result.fields }, { status: 422 });
	}
	return json(result.error, { status: result.code });
}

export async function DELETE({ locals }: RequestEvent) {
	requireRole(locals, ADMIN_ROLES);

	const result = await new BrandService().remove();
	return json(result.ok ? null : result.error, { status: result.code });
}
