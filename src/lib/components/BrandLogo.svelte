<script lang="ts">
	let {
		version,
		alt,
		class: className
	}: { version: number | null | undefined; alt?: string | null; class: string } = $props();
</script>

<!-- Without a custom logo the default arrives via a redirect. -->
<img src="/branding/logo.png?v={version ?? 'default'}" alt={alt ?? 'Loom-Hub'} class={className} />
