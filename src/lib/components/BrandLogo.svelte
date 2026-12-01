<script lang="ts">
	let { version, class: className }: { version: number | null | undefined; class: string } =
		$props();
</script>

{#if version}
	<img src="/branding/logo.png?v={version}" alt="Loom-Hub" class={className} />
{/if}
