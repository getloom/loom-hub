import { redirect, type Handle } from '@sveltejs/kit';
import { resolveSession } from '$lib/system/auth/requestAuth.server';
import { startInvitationExpiryScheduler } from '$lib/system/invitations/expireInvitations.server';
import { applyDefaultSettings } from '$lib/system/settings/settingsConfig.server';

await applyDefaultSettings();
startInvitationExpiryScheduler();

const publicRoutes = [
	'/signin',
	'/register',
	'/auth/keycloak/login',
	'/auth/keycloak/callback',
	'/auth/logout',
	'/api/registration',
	'/branding/logo.png',
	'/branding/favicon.ico',
	'/branding/brand.json',
	'/branding/theme.css',
	'/branding/keycloak.css',
	'/branding/mediawiki.css',
	'/branding/nodebb.css'
];

export const handle: Handle = async ({ event, resolve }) => {
	const { keycloakSubject, roles } = await resolveSession(event.cookies);

	if (!keycloakSubject && !publicRoutes.includes(event.url.pathname)) {
		throw redirect(303, '/signin');
	}

	if (keycloakSubject) {
		event.locals.keycloakSubject = keycloakSubject;
		event.locals.roles = roles ?? [];
	}

	return resolve(event);
};
