import { describe, it, expect, afterEach } from 'vitest';
import sinon from 'sinon';
import type { RequestEvent } from '@sveltejs/kit';
import { SettingsService } from '$lib/system/settings/settingsService.server';
import { GET } from './+server';

const row = (key: string) => ({ key, value: 'x', created_at: new Date(), updated_at: null });

afterEach(() => sinon.restore());

describe('GET /api/admin/settings', () => {
	it('omits branding:* settings from the list', async () => {
		sinon.stub(SettingsService.prototype, 'listSettings').resolves({
			ok: true,
			data: [row('invite_count_limit'), row('branding:name'), row('invite_count_cycle')],
			code: 200
		});

		const response = await GET({ locals: { roles: ['founder'] } } as unknown as RequestEvent);

		expect((await response.json()).map((s: { key: string }) => s.key)).toEqual([
			'invite_count_limit',
			'invite_count_cycle'
		]);
	});
});
