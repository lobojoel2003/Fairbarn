<script lang="ts">
	let { size = 28, class: className = '' }: { size?: number; class?: string } = $props();
</script>

<svg
	class={className}
	width={size}
	height={size}
	viewBox="0 0 64 64"
	aria-hidden="true"
	xmlns="http://www.w3.org/2000/svg"
>
	<path d="M6 30 13 15 32 6l19 9 7 15v28H6z" fill="#7f1d1d" />
	<path
		d="M6 30 13 15 32 6l19 9 7 15"
		fill="none"
		stroke="#3a0909"
		stroke-width="2.5"
		stroke-linejoin="round"
	/>
	<rect x="27" y="17" width="10" height="8" rx="1" fill="#f2bc2c" />
	<rect x="21" y="34" width="22" height="24" fill="#fdf4f3" />
	<path d="M21 34l22 24M43 34 21 58" stroke="#7f1d1d" stroke-width="2.5" />
	<rect x="21" y="34" width="22" height="24" fill="none" stroke="#fdf4f3" stroke-width="2" />
</svg>
