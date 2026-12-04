<script lang="ts">
	let {
		version,
		alt,
		class: className
	}: { version: number | null | undefined; alt?: string | null; class: string } = $props();
</script>

{#if version}
	<img src="/branding/logo.png?v={version}" alt={alt ?? 'Loom-Hub'} class={className} />
{/if}
