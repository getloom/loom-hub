import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Page from './+page.svelte';

describe('/signin/+page.svelte', () => {
	it('renders the SSO sign-in link and the register link', async () => {
		render(Page);

		await expect.element(page.getByRole('link', { name: 'Sign in with SSO' })).toBeInTheDocument();
		const registerLink = page.getByRole('link', { name: 'Register with code' });
		await expect.element(registerLink).toBeInTheDocument();
		await expect.element(registerLink).toHaveAttribute('href', '/register');
	});

	it('shows the custom logo when there is one', async () => {
		render(Page, {
			data: {
				title: 'Sign in',
				isAuthenticated: false,
				isAdmin: false,
				logoVersion: 123,
				brand: null
			}
		});

		await expect
			.element(page.getByAltText('Loom-Hub'))
			.toHaveAttribute('src', '/branding/logo.png?v=123');
	});

	it('uses the brand name as the logo alt text when a brand is set', async () => {
		render(Page, {
			data: {
				title: 'Sign in',
				isAuthenticated: false,
				isAdmin: false,
				logoVersion: 123,
				brand: { name: 'Quiche Pizza', version: 1 }
			}
		});

		await expect
			.element(page.getByAltText('Quiche Pizza'))
			.toHaveAttribute('src', '/branding/logo.png?v=123');
	});

	it('shows no logo when there is none', async () => {
		render(Page, {
			data: {
				title: 'Sign in',
				isAuthenticated: false,
				isAdmin: false,
				logoVersion: null,
				brand: null
			}
		});

		await expect.element(page.getByRole('heading', { level: 1 })).toBeInTheDocument();
		await expect.element(page.getByAltText('Loom-Hub')).not.toBeInTheDocument();
	});
});
