import { describe, it, expect, vi, beforeEach } from 'vitest';

const env = vi.hoisted(() => ({}) as Record<string, string | undefined>);
vi.mock('$env/dynamic/private', () => ({ env }));

// options are read at import time, so re-import after changing env
const load = () => import('./postgres.server');

describe('getSql', () => {
	beforeEach(() => {
		vi.resetModules();
		delete (globalThis as { loomSql?: unknown }).loomSql;
		for (const key of Object.keys(env)) delete env[key];
	});

	it('returns the same pool on every call', async () => {
		const { getSql } = await load();
		expect(getSql()).toBe(getSql());
	});

	it('reuses the pool after the module is reloaded', async () => {
		const first = (await load()).getSql();
		vi.resetModules();
		expect((await load()).getSql()).toBe(first);
	});

	it.each([
		[undefined, 10],
		['', 10],
		['5', 5]
	])('with PGMAX=%j has a maximum of %i', async (value, expected) => {
		env.PGMAX = value;
		const { getSql } = await load();
		expect(getSql().options.max).toBe(expected);
	});

	it.each([
		[undefined, 'loom-hub'],
		['custom-name', 'custom-name']
	])('with PGAPPNAME=%j is labelled %s', async (value, expected) => {
		env.PGAPPNAME = value;
		const { getSql } = await load();
		expect(getSql().options.connection.application_name).toBe(expected);
	});

	it('is shared by every service', async () => {
		const sql = (await load()).getSql();
		const { UsersService } = await import('$lib/system/users/usersService.server');
		const { InvitationService } = await import('$lib/system/invitations/invitationsService.server');
		const { PostsService } = await import('$lib/system/posts/postsService.server');
		const { SettingsService } = await import('$lib/system/settings/settingsService.server');
		const { RegistrationService } = await import(
			'$lib/system/registration/registrationService.server'
		);
		const { SiteService } = await import('$lib/system/site/siteService.server');

		const repos = [
			new UsersService().usersRepo,
			new InvitationService().invitationRepo,
			new InvitationService().settingsService.settingsRepo,
			new PostsService().postsRepo,
			new SettingsService().settingsRepo,
			new RegistrationService().invitationRepo,
			new RegistrationService().settingsService.settingsRepo,
			new SiteService().siteRepo
		];
		for (const repo of repos) expect(repo.sql).toBe(sql);
	});
});
