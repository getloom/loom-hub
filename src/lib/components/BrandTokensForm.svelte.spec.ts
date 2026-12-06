import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import BrandTokensForm from './BrandTokensForm.svelte';
import { deriveBrand } from '$lib/system/branding/brandDerive';
import {
	DEFAULT_BRAND_TOKENS,
	type BrandDocument,
	type BrandTokens
} from '$lib/system/branding/brandTokens';

const invalidateAll = vi.fn();

vi.mock('$app/navigation', () => ({
	invalidateAll: () => invalidateAll()
}));

function makeBrand(tokens: Partial<BrandTokens> = {}): BrandDocument {
	const full = { ...DEFAULT_BRAND_TOKENS, ...tokens };
	return {
		schemaVersion: 1,
		updatedAt: '2026-12-03T21:00:00.000Z',
		tokens: full,
		derived: deriveBrand(full)
	};
}

const field = (label: string) => page.getByRole('textbox', { name: label, exact: true });
const saveButton = () => page.getByRole('button', { name: 'Save brand' });
const resetButton = () => page.getByRole('button', { name: 'Reset brand' });

function lastRequest() {
	const calls = vi.mocked(fetch).mock.calls;
	return calls[calls.length - 1];
}

beforeEach(() => {
	invalidateAll.mockReset();
	vi.stubGlobal('fetch', vi.fn());
});

describe('BrandTokensForm', () => {
	it('renders the defaults with Save and Reset enabled when no brand is loaded', async () => {
		render(BrandTokensForm, { brand: null });

		await expect.element(page.getByText('Not set: using defaults')).toBeInTheDocument();
		await expect.element(field('Name')).toHaveValue('Loom-Hub');
		await expect.element(field('Primary colour')).toHaveValue('#8200db');
		await expect.element(field('Accent colour')).toHaveValue('#ff6900');
		await expect.element(field('Font stack')).toHaveValue('');
		await expect.element(saveButton()).not.toBeDisabled();
		await expect.element(resetButton()).not.toBeDisabled();
	});

	it('renders saved tokens and keeps Save disabled until a change', async () => {
		render(BrandTokensForm, { brand: makeBrand({ name: 'Quiche Pizza', primary: '#0f766e' }) });

		await expect.element(page.getByText(/^Last saved /)).toBeInTheDocument();
		await expect.element(field('Name')).toHaveValue('Quiche Pizza');
		await expect.element(saveButton()).toBeDisabled();
		await expect.element(resetButton()).not.toBeDisabled();

		await userEvent.fill(field('Name'), 'Quiche');

		await expect.element(saveButton()).not.toBeDisabled();
	});

	it('shows an inline error and disables Save for an invalid hex', async () => {
		render(BrandTokensForm, { brand: null });

		await userEvent.fill(field('Primary colour'), '#zzz');

		await expect
			.element(page.getByText('Primary colour must be a hex colour like #8200db'))
			.toBeInTheDocument();
		await expect.element(saveButton()).toBeDisabled();
	});

	it('shows an inline error for a font stack containing a semicolon', async () => {
		render(BrandTokensForm, { brand: null });

		await userEvent.fill(field('Font stack'), 'a;b');

		await expect
			.element(page.getByText('Font stack may only contain font names, quotes, commas and spaces'))
			.toBeInTheDocument();
		await expect.element(saveButton()).toBeDisabled();
	});

	it('updates the hex field and preview from the colour picker', async () => {
		render(BrandTokensForm, { brand: null });
		const picker = page.getByLabelText('Primary colour picker');

		await userEvent.fill(picker, '#facc15');

		await expect.element(field('Primary colour')).toHaveValue('#facc15');
		await expect
			.element(page.getByTestId('brand-preview-light'))
			.toHaveStyle({ backgroundColor: 'rgb(250, 204, 21)', color: 'rgb(0, 0, 0)' });
	});

	it('saves the draft with PUT and refreshes', async () => {
		vi.mocked(fetch).mockResolvedValue(new Response('{}', { status: 200 }));
		render(BrandTokensForm, { brand: null });

		await userEvent.fill(field('Name'), 'Quiche Pizza');
		await saveButton().click();

		await expect.poll(() => invalidateAll).toHaveBeenCalledTimes(1);
		const [url, init] = lastRequest();
		expect(url).toBe('/api/admin/branding/brand.json');
		expect(init?.method).toBe('PUT');
		expect(JSON.parse(init?.body as string)).toEqual({
			name: 'Quiche Pizza',
			primary: '#8200db',
			primaryDark: '',
			accent: '#ff6900',
			bgLight: '',
			bgDark: '',
			fontStack: '',
			loginMessage: '',
			ssoLabel: '',
			emailFromName: ''
		});
	});

	it('shows server field errors from a 422', async () => {
		vi.mocked(fetch).mockResolvedValue(
			new Response(
				JSON.stringify({ error: 'Invalid brand', fields: { name: 'Name is taken by the server' } }),
				{ status: 422 }
			)
		);
		render(BrandTokensForm, { brand: null });

		await saveButton().click();

		await expect.element(page.getByText('Name is taken by the server')).toBeInTheDocument();
		expect(invalidateAll).not.toHaveBeenCalled();
	});

	it('shows a string error body from a 500', async () => {
		vi.mocked(fetch).mockResolvedValue(
			new Response(JSON.stringify('Failed to save brand on disk'), { status: 500 })
		);
		render(BrandTokensForm, { brand: null });

		await saveButton().click();

		await expect.element(page.getByText('Failed to save brand on disk')).toBeInTheDocument();
		expect(invalidateAll).not.toHaveBeenCalled();
	});

	it('clears an optional colour', async () => {
		render(BrandTokensForm, { brand: null });

		await page.getByRole('button', { name: 'Clear Accent colour' }).click();

		await expect.element(field('Accent colour')).toHaveValue('');
		await expect.element(page.getByRole('button', { name: 'Clear Accent colour' })).toBeDisabled();
	});

	it('asks for confirmation, then resets with DELETE and refreshes', async () => {
		vi.mocked(fetch).mockResolvedValue(new Response('null', { status: 200 }));
		render(BrandTokensForm, { brand: makeBrand() });

		await resetButton().click();
		await expect.element(page.getByText(/^Reset the brand to its default/)).toBeInTheDocument();
		expect(fetch).not.toHaveBeenCalled();

		await page.getByRole('button', { name: 'Delete', exact: true }).click();

		await expect.poll(() => invalidateAll).toHaveBeenCalledTimes(1);
		expect(fetch).toHaveBeenCalledWith('/api/admin/branding/brand.json', { method: 'DELETE' });
	});

	it('shows a load error and allows Reset when the saved brand cannot be read', async () => {
		render(BrandTokensForm, { brand: null, loadError: 'Brand file is invalid' });

		await expect.element(page.getByText('Brand file is invalid')).toBeInTheDocument();
		await expect.element(resetButton()).not.toBeDisabled();
	});
});
