import { describe, it, expect, afterEach } from 'vitest';
import sinon from 'sinon';
import type { RequestEvent } from '@sveltejs/kit';
import { SettingsService } from '$lib/system/settings/settingsService.server';
import { GET, PUT, DELETE } from './+server';

const setting = { key: 'invite_count_limit', value: '5', created_at: new Date(), updated_at: null };

function makeEvent(key: string, method = 'GET'): RequestEvent {
	return {
		params: { key },
		locals: { roles: ['founder'] },
		request: new Request('http://localhost', {
			method,
			body: method === 'PUT' ? JSON.stringify({ value: 'x' }) : undefined
		})
	} as unknown as RequestEvent;
}

afterEach(() => sinon.restore());

describe('/api/admin/settings/[key]', () => {
	it.each([
		['GET', GET, 'getSetting'],
		['PUT', PUT, 'upsertSetting'],
		['DELETE', DELETE, 'deleteSetting']
	] as const)(
		'%s returns 403 for branding:name without calling the service',
		async (method, handler, fn) => {
			const stub = sinon.stub(SettingsService.prototype, fn);

			const response = await handler(makeEvent('branding:name', method));

			expect(response.status).toBe(403);
			expect(stub.called).toBe(false);
		}
	);

	it('still serves a normal key', async () => {
		sinon
			.stub(SettingsService.prototype, 'getSetting')
			.resolves({ ok: true, data: setting, code: 200 });

		const response = await GET(makeEvent('invite_count_limit'));

		expect(response.status).toBe(200);
		expect((await response.json()).key).toBe('invite_count_limit');
	});
});
