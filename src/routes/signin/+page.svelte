<script lang="ts">
	import { Button } from 'svelte-ux';
	import BrandLogo from '$lib/components/BrandLogo.svelte';

	let { data } = $props();
</script>

<div class="flex min-h-screen items-center justify-center p-6">
	<div class="w-full max-w-md text-center">
		<BrandLogo
			version={data?.logoVersion}
			alt={data?.brand?.name}
			class="mx-auto mb-4 max-h-24 w-auto max-w-full object-contain"
		/>
		<h1 class="mb-6 text-2xl font-bold">Welcome</h1>

		<div class="flex justify-center gap-2">
			<Button href="/auth/keycloak/login" variant="fill" color="primary">Sign in with SSO</Button>
			<Button href="/register" variant="fill" color="primary">Register with code</Button>
		</div>
	</div>
</div>
