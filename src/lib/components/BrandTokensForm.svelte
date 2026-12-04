<script lang="ts">
	import { untrack } from 'svelte';
	import { Button, Dialog, TextField } from 'svelte-ux';
	import { invalidateAll } from '$app/navigation';
	import { deriveBrand } from '$lib/system/branding/brandDerive';
	import {
		BRAND_FIELDS,
		BRAND_TOKEN_KEYS,
		DEFAULT_BRAND_TOKENS,
		validateBrandTokens,
		type BrandDocument,
		type BrandFieldErrors,
		type BrandTokenKey,
		type BrandTokens
	} from '$lib/system/branding/brandTokens';

	let { brand, loadError = null }: { brand: BrandDocument | null; loadError?: string | null } =
		$props();

	type Draft = Record<BrandTokenKey, string>;

	function toDraft(tokens: BrandTokens): Draft {
		return Object.fromEntries(BRAND_TOKEN_KEYS.map((key) => [key, tokens[key] ?? ''])) as Draft;
	}

	function savedTokens(): BrandTokens {
		return brand?.tokens ?? DEFAULT_BRAND_TOKENS;
	}

	let draft = $state<Draft>(toDraft(untrack(savedTokens)));
	let serverErrors = $state<BrandFieldErrors>({});
	let actionError = $state<string | null>(null);
	let saving = $state(false);
	let resetting = $state(false);
	let confirmingReset = $state(false);

	// Re-sync after a save or reset, when invalidateAll() brings a new brand.
	let syncedAt = untrack(() => brand?.updatedAt);
	$effect.pre(() => {
		const updatedAt = brand?.updatedAt;
		if (updatedAt === syncedAt) return;
		syncedAt = updatedAt;
		draft = toDraft(untrack(savedTokens));
		serverErrors = {};
	});

	let validation = $derived(validateBrandTokens(draft));
	let clientErrors = $derived<BrandFieldErrors>(validation.ok ? {} : validation.fields);
	let preview = $derived(validation.ok ? deriveBrand(validation.tokens) : null);
	let previewTokens = $derived(validation.ok ? validation.tokens : null);

	function normalized(key: BrandTokenKey, value: string): string | null {
		const trimmed = value.trim();
		if (trimmed === '') return null;
		return BRAND_FIELDS[key].kind === 'color' ? trimmed.toLowerCase() : trimmed;
	}

	// Without a saved brand the draft always counts as dirty, so the defaults can be saved.
	let dirty = $derived(
		!brand || BRAND_TOKEN_KEYS.some((key) => normalized(key, draft[key]) !== brand.tokens[key])
	);
	let busy = $derived(saving || resetting);
	let hasClientErrors = $derived(Object.keys(clientErrors).length > 0);

	function fieldError(key: BrandTokenKey | '_form'): string | undefined {
		return serverErrors[key] ?? clientErrors[key];
	}

	function pickerValue(value: string): string {
		const trimmed = value.trim();
		return /^#[0-9a-f]{6}$/i.test(trimmed) ? trimmed.toLowerCase() : '#000000';
	}

	function errorMessage(body: unknown, fallback: string): string {
		return typeof body === 'string' ? body : fallback;
	}

	async function save() {
		if (!dirty || hasClientErrors || busy) return;

		saving = true;
		serverErrors = {};
		actionError = null;

		try {
			const response = await fetch('/api/admin/branding/brand.json', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(draft)
			});

			if (!response.ok) {
				// The body may also be non-JSON or { message }, e.g. from a 403.
				const body = await response.json().catch(() => null);
				if (response.status === 422 && body && typeof body === 'object' && 'fields' in body) {
					serverErrors = body.fields as BrandFieldErrors;
				} else {
					actionError = errorMessage(body, 'Failed to save brand');
				}
				return;
			}

			await invalidateAll();
		} catch {
			actionError = 'Failed to save brand';
		} finally {
			saving = false;
		}
	}

	async function reset() {
		confirmingReset = false;
		resetting = true;
		serverErrors = {};
		actionError = null;

		try {
			const response = await fetch('/api/admin/branding/brand.json', { method: 'DELETE' });

			if (!response.ok) {
				const body = await response.json().catch(() => null);
				actionError = errorMessage(body, 'Failed to reset brand');
				return;
			}

			await invalidateAll();
		} catch {
			actionError = 'Failed to reset brand';
		} finally {
			resetting = false;
		}
	}

	function formatDate(value: string): string {
		return new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(
			new Date(value)
		);
	}
</script>

<div class="mb-6 flex flex-col gap-4 rounded border border-surface-300 p-4">
	<div>
		<h3 class="font-bold">Brand</h3>
		<p class="text-sm text-surface-content/70">
			{#if brand}
				Last saved {formatDate(brand.updatedAt)}
			{:else}
				Not set: using defaults
			{/if}
		</p>
	</div>

	{#if loadError}
		<p class="text-sm text-red-600">{loadError}</p>
	{/if}
	{#if fieldError('_form')}
		<p class="text-sm text-red-600">{fieldError('_form')}</p>
	{/if}

	<div class="grid gap-4 sm:grid-cols-2">
		{#each BRAND_TOKEN_KEYS as key (key)}
			{@const config = BRAND_FIELDS[key]}
			{@const error = fieldError(key)}
			<div class:sm:col-span-2={config.kind === 'multiline'}>
				{#if config.kind === 'color'}
					<div class="flex items-end gap-2">
						<input
							type="color"
							class="h-10 w-12 shrink-0 cursor-pointer rounded border border-surface-300"
							aria-label="{config.label} picker"
							value={pickerValue(draft[key])}
							oninput={(event) => (draft[key] = event.currentTarget.value)}
							disabled={busy}
						/>
						<div class="flex-1">
							<TextField label={config.label} bind:value={draft[key]} disabled={busy} />
						</div>
						{#if !config.required}
							<Button
								variant="outline"
								size="sm"
								aria-label="Clear {config.label}"
								disabled={busy || draft[key] === ''}
								onclick={() => (draft[key] = '')}
							>
								Clear
							</Button>
						{/if}
					</div>
				{:else}
					<TextField
						label={config.label}
						bind:value={draft[key]}
						multiline={config.kind === 'multiline'}
						disabled={busy}
					/>
				{/if}
				<p class="mt-1 text-sm text-surface-content/70">{config.description}</p>
				{#if error}
					<p class="mt-1 text-sm text-red-600">{error}</p>
				{/if}
			</div>
		{/each}
	</div>

	{#if preview && previewTokens}
		<div class="flex flex-wrap items-center gap-2" data-testid="brand-preview">
			<span
				class="rounded px-3 py-2"
				style:background-color={previewTokens.primary}
				style:color={preview.primaryContent}
				data-testid="brand-preview-light"
			>
				{previewTokens.name} (light)
			</span>
			<span
				class="rounded px-3 py-2"
				style:background-color={preview.primaryDark}
				style:color={preview.primaryDarkContent}
				data-testid="brand-preview-dark"
			>
				{previewTokens.name} (dark)
			</span>
			{#if previewTokens.accent && preview.accentContent}
				<span
					class="rounded-full px-3 py-1 text-sm"
					style:background-color={previewTokens.accent}
					style:color={preview.accentContent}
				>
					Accent
				</span>
			{/if}
		</div>
	{/if}

	{#if actionError}
		<p class="text-sm text-red-600">{actionError}</p>
	{/if}

	<div class="flex gap-2">
		<Button
			variant="fill"
			color="primary"
			disabled={!dirty || hasClientErrors || busy}
			onclick={save}
		>
			{saving ? 'Saving...' : 'Save brand'}
		</Button>
		<Button
			variant="outline"
			disabled={(!brand && !loadError) || busy}
			onclick={() => (confirmingReset = true)}
		>
			Reset brand
		</Button>
	</div>
</div>

<Dialog open={confirmingReset} persistent on:close={() => (confirmingReset = false)}>
	<div slot="title">Reset brand</div>
	<div class="p-4">
		<p>
			Delete brand.json? The hub returns to its default colours and name, and other apps that read
			the brand file will lose it.
		</p>
	</div>
	<div slot="actions" class="flex justify-end gap-2 p-4">
		<Button onclick={() => (confirmingReset = false)}>Cancel</Button>
		<Button variant="fill" color="danger" onclick={reset}>Delete</Button>
	</div>
</Dialog>
