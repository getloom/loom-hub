import { describe, it, expect, afterEach } from 'vitest';
import sinon from 'sinon';
import { BrandingService } from '$lib/system/branding/brandingService.server';
import { BrandService } from '$lib/system/branding/brandService.server';
import type { LayoutServerLoad } from './$types';

const { load } = await import('./+layout.server');

function loadEvent(locals: { keycloakSubject?: string; roles?: string[] }) {
	return { locals } as unknown as Parameters<LayoutServerLoad>[0];
}

afterEach(() => {
	sinon.restore();
});

describe('root layout load', () => {
	it('returns a null brand when there is no brand file', async () => {
		sinon.stub(BrandingService.prototype, 'version').resolves(null);
		sinon.stub(BrandService.prototype, 'summary').resolves(null);

		const result = await load(loadEvent({}));

		expect(result).toEqual({
			isAuthenticated: false,
			isAdmin: false,
			logoVersion: null,
			brand: null
		});
	});

	it('returns the brand summary and logo version when they exist', async () => {
		const version = sinon.stub(BrandingService.prototype, 'version').resolves(111);
		sinon.stub(BrandService.prototype, 'summary').resolves({ name: 'Quiche Pizza', version: 222 });

		const result = await load(loadEvent({ keycloakSubject: 'sub', roles: ['founder'] }));

		expect(result).toEqual({
			isAuthenticated: true,
			isAdmin: true,
			logoVersion: 111,
			brand: { name: 'Quiche Pizza', version: 222 }
		});
		expect(version.calledOnceWith('logo.png')).toBe(true);
	});
});
