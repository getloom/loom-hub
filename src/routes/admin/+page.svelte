<script lang="ts">
	import { Button, Dialog, SelectField, Table, TextField } from 'svelte-ux';
	import { invalidateAll } from '$app/navigation';
	import type { ColumnDef } from '@layerstack/svelte-table';
	import type {
		InvitationWithUsernames,
		Redemption
	} from '$lib/system/invitations/invitationsService';
	import type { Setting } from '$lib/system/settings/settingsService';
	import { SETTINGS_FIELD_CONFIG } from '$lib/system/settings/settingsFieldConfig';
	import { BRANDING_ASSETS, type BrandingFile } from '$lib/system/branding/brandingAssets';
	import BrandTokensForm from '$lib/components/BrandTokensForm.svelte';

	let { data } = $props();
	let error = $state<string | null>(null);
	let invitations: InvitationWithUsernames[] = $derived(data.invitations);
	let revokingTarget = $state<{
		invitation: InvitationWithUsernames;
		redemption: Redemption;
	} | null>(null);
	let confirmText = $state('');
	let revoking = $state(false);

	let settings: Setting[] = $derived([...data.settings].sort((a, b) => a.key.localeCompare(b.key)));
	let settingsDrafts = $state<Record<string, string>>({});
	let settingsSaving = $state<Record<string, boolean>>({});
	let settingsErrors = $state<Record<string, string>>({});

	function originalValue(key: string): string {
		return settings.find((s) => s.key === key)?.value ?? '';
	}

	function currentValue(key: string): string {
		return settingsDrafts[key] ?? originalValue(key);
	}

	function isDirty(key: string): boolean {
		return key in settingsDrafts && settingsDrafts[key] !== originalValue(key);
	}

	function validationError(key: string): string | null {
		const config = SETTINGS_FIELD_CONFIG[key];
		if (config?.type !== 'number') return null;
		return config.validate(currentValue(key));
	}

	function setDraft(key: string, value: string) {
		settingsDrafts[key] = value;
	}

	async function saveSetting(key: string) {
		if (!isDirty(key) || validationError(key)) return;

		settingsSaving[key] = true;
		settingsErrors[key] = '';

		try {
			const response = await fetch(`/api/admin/settings/${key}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ value: settingsDrafts[key] })
			});

			if (!response.ok) {
				const result = await response.json();
				settingsErrors[key] = result.error ?? 'Failed to save setting';
				return;
			}

			delete settingsDrafts[key];
			await invalidateAll();
		} catch {
			settingsErrors[key] = 'Failed to save setting';
		} finally {
			settingsSaving[key] = false;
		}
	}

	const brandingFiles = Object.keys(BRANDING_ASSETS) as BrandingFile[];
	let brandingBusy = $state<Partial<Record<BrandingFile, boolean>>>({});
	let brandingErrors = $state<Partial<Record<BrandingFile, string>>>({});
	let brandingInputs = $state<Partial<Record<BrandingFile, HTMLInputElement>>>({});

	async function changeBranding(file: BrandingFile, init: RequestInit, fallbackError: string) {
		brandingBusy[file] = true;
		brandingErrors[file] = '';

		try {
			const response = await fetch(`/api/admin/branding/${file}`, init);

			if (!response.ok) {
				// The body may also be non-JSON or { message }, e.g. from the body size limit or a 403.
				const body = await response.json().catch(() => null);
				brandingErrors[file] = typeof body === 'string' ? body : fallbackError;
				return;
			}

			await invalidateAll();
		} catch {
			brandingErrors[file] = fallbackError;
		} finally {
			brandingBusy[file] = false;
		}
	}

	async function uploadBranding(file: BrandingFile, event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const upload = input.files?.[0];
		if (!upload) return;

		const body = new FormData();
		body.append('file', upload);
		await changeBranding(file, { method: 'PUT', body }, 'Failed to upload file');

		// Cleared so that choosing the same file again fires another change event.
		input.value = '';
	}

	async function resetBranding(file: BrandingFile) {
		await changeBranding(file, { method: 'DELETE' }, 'Failed to reset file');
	}

	function formatDate(value: Date | string | null): string {
		if (!value) return '—';
		const date = value instanceof Date ? value : new Date(value);
		return new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(
			date
		);
	}

	function redeemerName(redemption: Redemption): string {
		return redemption.username ?? redemption.user_sub;
	}

	function formatUses(row: InvitationWithUsernames): string {
		return `${row.use_count} / ${row.max_uses ?? '∞'}`;
	}

	function openRevokeModal(invitation: InvitationWithUsernames, redemption: Redemption) {
		revokingTarget = { invitation, redemption };
		confirmText = '';
	}

	function closeRevokeModal() {
		revokingTarget = null;
		confirmText = '';
	}

	async function handleRevoke() {
		if (!revokingTarget || confirmText !== 'REVOKE') return;

		const { invitation, redemption } = revokingTarget;
		revoking = true;
		error = null;

		try {
			const response = await fetch(
				`/api/admin/invitations/${invitation.invite_id}/redemptions/${redemption.redemption_id}/revoke`,
				{
					method: 'POST'
				}
			);

			if (!response.ok) {
				const result = await response.json();
				error = result.error ?? 'Failed to revoke user';
				return;
			}

			closeRevokeModal();
			await invalidateAll();
		} catch {
			error = 'Failed to revoke user';
		} finally {
			revoking = false;
		}
	}

	const columns: ColumnDef<InvitationWithUsernames>[] = [
		{ name: 'invite_code', header: 'Invite Code' },
		{
			name: 'created_by',
			header: 'Created By',
			value: (row) => row.created_by_username ?? row.created_by
		},
		{ name: 'uses', header: 'Uses', value: (row) => formatUses(row) },
		{
			name: 'used_by',
			header: 'Used By',
			value: (row) => row.redemptions.map(redeemerName).join(', ')
		},
		{ name: 'status', header: 'Status' },
		{ name: 'expires_at', header: 'Expires At', value: (row) => formatDate(row.expires_at) },
		{ name: 'created_at', header: 'Created At', value: (row) => formatDate(row.created_at) },
		{ name: 'updated_at', header: 'Updated At', value: (row) => formatDate(row.updated_at) }
	];
</script>

<div class="mx-auto max-w-6xl p-6">
	<div class="mb-6 flex items-center justify-between">
		<h1 class="text-2xl font-bold">Admin</h1>
	</div>

	<div class="mb-6 flex items-center justify-between">
		<h2 class="text-1xl font-bold">Invitations</h2>
	</div>

	{#if error}
		<p class="mb-4 text-red-600">{error}</p>
	{/if}

	{#if invitations.length === 0}
		<p>No invitations found.</p>
	{:else}
		<Table
			{columns}
			data={invitations}
			classes={{
				thead: 'bg-surface-200 border-b-2 border-surface-300',
				th: 'px-4 py-2 text-left'
			}}
		>
			<svelte:fragment slot="data" let:data>
				<tbody class="[&>tr:nth-child(even)]:bg-surface-200">
					{#each data ?? [] as row}
						<tr class="divide-x divide-surface-300">
							<td class="px-4 py-2 text-left">
								<span class="flex items-center justify-between gap-2">
									{row.invite_code}
								</span>
							</td>
							<td class="px-4 py-2 text-left">{row.created_by_username ?? row.created_by ?? '—'}</td
							>
							<td class="px-4 py-2 text-left">{formatUses(row)}</td>
							<td class="px-4 py-2 text-left">
								{#each row.redemptions as redemption (redemption.redemption_id)}
									<div class="flex items-center justify-between gap-2 py-1">
										<span>
											{redeemerName(redemption)}
											<span class="text-sm text-surface-content/70">({redemption.status})</span>
										</span>
										<Button
											variant="outline"
											color="danger"
											size="sm"
											disabled={redemption.status !== 'active'}
											aria-label="Revoke user {redeemerName(redemption)}"
											onclick={() => openRevokeModal(row, redemption)}
										>
											Revoke
										</Button>
									</div>
								{:else}
									—
								{/each}
							</td>
							<td class="px-4 py-2 text-left">{row.status}</td>
							<td class="px-4 py-2 text-left">{formatDate(row.expires_at)}</td>
							<td class="px-4 py-2 text-left">{formatDate(row.created_at)}</td>
							<td class="px-4 py-2 text-left">{formatDate(row.updated_at)}</td>
						</tr>
					{/each}
				</tbody>
			</svelte:fragment>
		</Table>
	{/if}

	<Dialog open={revokingTarget !== null} persistent on:close={closeRevokeModal}>
		<div slot="title">Revoke user</div>
		<div class="p-4">
			<p class="mb-4">
				Type <strong>REVOKE</strong> to deactivate user
				<strong>{revokingTarget ? redeemerName(revokingTarget.redemption) : ''}</strong>
				(invite <strong>{revokingTarget?.invitation.invite_code}</strong>). This cannot be undone.
			</p>
			<TextField label="Confirmation" bind:value={confirmText} placeholder="REVOKE" />
		</div>
		<div slot="actions" class="flex justify-end gap-2 p-4">
			<Button onclick={closeRevokeModal} disabled={revoking}>Cancel</Button>
			<Button
				variant="fill"
				color="danger"
				disabled={confirmText !== 'REVOKE' || revoking}
				onclick={handleRevoke}
			>
				{revoking ? 'Revoking...' : 'Revoke'}
			</Button>
		</div>
	</Dialog>

	<div class="mb-6 flex items-center justify-between">
		<h2 class="text-1xl font-bold">Settings</h2>
	</div>

	<div class="mb-6 flex flex-col gap-4">
		{#each settings as setting (setting.key)}
			{@const config = SETTINGS_FIELD_CONFIG[setting.key]}
			{@const fieldError = validationError(setting.key)}
			<div class="flex items-start gap-4 rounded border border-surface-300 p-4">
				<div class="flex-1">
					{#if config?.type === 'select'}
						<SelectField
							label={config.label}
							options={config.options}
							value={currentValue(setting.key)}
							on:change={(e) => setDraft(setting.key, String(e.detail.value ?? ''))}
						/>
					{:else if config?.type === 'number'}
						<TextField
							type="integer"
							label={config.label}
							value={currentValue(setting.key)}
							on:change={(e) => setDraft(setting.key, String(e.detail.value ?? ''))}
						/>
					{:else}
						<TextField
							label={setting.key}
							value={currentValue(setting.key)}
							on:change={(e) => setDraft(setting.key, String(e.detail.value ?? ''))}
						/>
					{/if}
					{#if config?.description}
						<p class="mt-1 text-sm text-surface-content/70">{config.description}</p>
					{/if}
					{#if fieldError}
						<p class="mt-1 text-sm text-red-600">{fieldError}</p>
					{/if}
					{#if settingsErrors[setting.key]}
						<p class="mt-1 text-sm text-red-600">{settingsErrors[setting.key]}</p>
					{/if}
				</div>
				<Button
					variant="fill"
					color="primary"
					disabled={!isDirty(setting.key) || !!fieldError || settingsSaving[setting.key]}
					onclick={() => saveSetting(setting.key)}
				>
					{settingsSaving[setting.key] ? 'Saving...' : 'Save'}
				</Button>
			</div>
		{/each}
	</div>

	<div class="mb-6 flex items-center justify-between">
		<h2 class="text-1xl font-bold">Branding</h2>
	</div>

	<BrandTokensForm brand={data.brand} loadError={data.brandError} />

	<div class="mb-6 grid gap-4 sm:grid-cols-2">
		{#each brandingFiles as file (file)}
			{@const asset = BRANDING_ASSETS[file]}
			{@const custom = data.branding[file]}
			{@const name = asset.label.toLowerCase()}
			<div class="flex flex-col gap-3 rounded border border-surface-300 p-4">
				<div>
					<h3 class="font-bold">{asset.label}</h3>
					<p class="text-sm text-surface-content/70">
						{file.split('.')[1].toUpperCase()}, up to {asset.maxLabel}
					</p>
				</div>

				<div class="flex h-24 items-center justify-center">
					{#if file === 'favicon.ico'}
						<!-- Without a custom favicon the default arrives via a redirect. -->
						<img
							src="/branding/{file}?v={custom?.version ?? 'default'}"
							alt="Current {name}"
							class="h-8 w-8 object-contain"
						/>
					{:else if custom}
						<img
							src="/branding/{file}?v={custom.version}"
							alt="Current {name}"
							class="max-h-full max-w-full object-contain"
						/>
					{:else}
						<p class="text-sm text-surface-content/70">No {name} uploaded</p>
					{/if}
				</div>

				<input
					bind:this={brandingInputs[file]}
					type="file"
					accept={asset.accept}
					class="hidden"
					data-testid="upload-{file}"
					onchange={(event) => uploadBranding(file, event)}
					disabled={brandingBusy[file]}
				/>
				<div class="flex gap-2">
					<Button
						variant="fill"
						color="primary"
						disabled={brandingBusy[file]}
						onclick={() => brandingInputs[file]?.click()}
					>
						Upload {name}
					</Button>
					<Button
						variant="outline"
						disabled={!custom || brandingBusy[file]}
						onclick={() => resetBranding(file)}
					>
						Reset {name}
					</Button>
				</div>

				{#if brandingErrors[file]}
					<p class="text-sm text-red-600">{brandingErrors[file]}</p>
				{/if}
			</div>
		{/each}
	</div>
</div>
