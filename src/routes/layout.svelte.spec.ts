import { page } from 'vitest/browser';
import { describe, expect, it, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createRawSnippet } from 'svelte';
import Layout from './+layout.svelte';

const children = createRawSnippet(() => ({ render: () => '<p>page content</p>' }));

type Brand = { name: string; version: number } | null;

function renderLayout({
	brand = null,
	logoVersion = null,
	isAuthenticated = true
}: { brand?: Brand; logoVersion?: number | null; isAuthenticated?: boolean } = {}) {
	return render(Layout, {
		data: { isAuthenticated, isAdmin: false, logoVersion, brand },
		children
	});
}

function themeLinks() {
	return document.head.querySelectorAll('link[href^="/branding/theme.css"]');
}

afterEach(() => {
	document.title = '';
});

describe('/+layout.svelte', () => {
	it('shows Loom-Hub, titles the tab Hub and links no theme without a brand', async () => {
		renderLayout();

		await expect.element(page.getByRole('link', { name: 'Loom-Hub' })).toBeInTheDocument();
		await expect.poll(() => document.title).toBe('Hub');
		expect(themeLinks()).toHaveLength(0);
	});

	it('shows Loom-Hub in the header, titles the tab with the brand name and links the theme', async () => {
		renderLayout({ brand: { name: 'Quiche Pizza', version: 123 } });

		await expect.element(page.getByRole('link', { name: 'Loom-Hub' })).toBeInTheDocument();
		await expect.element(page.getByText('Quiche Pizza')).not.toBeInTheDocument();
		await expect.poll(() => document.title).toBe('Quiche Pizza');
		const links = themeLinks();
		expect(links).toHaveLength(1);
		expect(links[0].getAttribute('href')).toBe('/branding/theme.css?v=123');
	});

	it('shows the custom logo next to Loom-Hub', async () => {
		renderLayout({ brand: { name: 'Quiche Pizza', version: 123 }, logoVersion: 456 });

		await expect.element(page.getByRole('link', { name: 'Loom-Hub' })).toBeInTheDocument();
		expect(document.querySelector('img[src="/branding/logo.png?v=456"]')).not.toBeNull();
	});

	it('shows the default logo next to Loom-Hub without a custom logo or brand', async () => {
		renderLayout();

		await expect.element(page.getByRole('link', { name: 'Loom-Hub' })).toBeInTheDocument();
		expect(document.querySelector('img[src="/branding/logo.png?v=default"]')).not.toBeNull();
	});

	it('shows the default logo next to Loom-Hub with a brand but no custom logo', async () => {
		renderLayout({ brand: { name: 'Quiche Pizza', version: 123 } });

		await expect.element(page.getByRole('link', { name: 'Loom-Hub' })).toBeInTheDocument();
		expect(document.querySelector('img[src="/branding/logo.png?v=default"]')).not.toBeNull();
	});

	it('links the theme on signed-out pages too', async () => {
		renderLayout({ brand: { name: 'Quiche Pizza', version: 123 }, isAuthenticated: false });

		await expect.element(page.getByText('page content')).toBeInTheDocument();
		expect(themeLinks()).toHaveLength(1);
	});
});
