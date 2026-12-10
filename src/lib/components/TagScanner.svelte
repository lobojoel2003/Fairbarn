<script lang="ts">
	/**
	 * Scan an ear-tag barcode with the phone camera. Uses the browser's BarcodeDetector where
	 * available (Chrome on Android) and a bundled WebAssembly decoder elsewhere (iPhone), so
	 * it works offline at the scale.
	 */
	import { onDestroy } from 'svelte';
	import { Camera, X } from '@lucide/svelte';

	let { onscan }: { onscan: (value: string) => void } = $props();

	let open = $state(false);
	let error = $state<string | null>(null);
	let video = $state<HTMLVideoElement | null>(null);
	let stream: MediaStream | null = null;
	let timer: ReturnType<typeof setInterval> | null = null;

	interface Detector {
		detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
	}

	async function makeDetector(): Promise<Detector> {
		const formats = ['code_128', 'code_39', 'ean_13', 'upc_a', 'qr_code', 'data_matrix', 'itf'];
		const native = (globalThis as { BarcodeDetector?: new (o: { formats: string[] }) => Detector })
			.BarcodeDetector;
		if (native) return new native({ formats });
		const [{ BarcodeDetector, setZXingModuleOverrides }, wasm] = await Promise.all([
			import('barcode-detector/ponyfill'),
			import('zxing-wasm/reader/zxing_reader.wasm?url')
		]);
		const wasmUrl: string = wasm.default;
		setZXingModuleOverrides({
			locateFile: (path: string, prefix: string) =>
				path.endsWith('.wasm') ? wasmUrl : prefix + path
		});
		return new BarcodeDetector({ formats: formats as never });
	}

	async function start() {
		error = null;
		open = true;
		try {
			stream = await navigator.mediaDevices.getUserMedia({
				video: { facingMode: { ideal: 'environment' } },
				audio: false
			});
			await Promise.resolve();
			if (!video) return;
			video.srcObject = stream;
			await video.play();
			const detector = await makeDetector();
			let busy = false;
			const scan = async () => {
				if (busy || !video || video.readyState < 2) return;
				busy = true;
				try {
					const codes = await detector.detect(video);
					const value = codes[0]?.rawValue?.trim();
					if (value) {
						navigator.vibrate?.(60);
						stop();
						onscan(value);
					}
				} catch {
					/* keep scanning */
				} finally {
					busy = false;
				}
			};
			timer = setInterval(() => void scan(), 200);
		} catch (err) {
			error =
				err instanceof DOMException && err.name === 'NotAllowedError'
					? 'Camera permission was denied. Allow the camera for this site, or type the tag.'
					: 'Camera is not available here. Type the tag instead (the camera needs HTTPS).';
			stop(false);
		}
	}

	function stop(close = true) {
		if (timer) clearInterval(timer);
		timer = null;
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
		if (close) open = false;
	}

	onDestroy(() => stop());
</script>

<button
	type="button"
	class="btn btn-secondary btn-lg"
	onclick={start}
	aria-label="Scan ear tag with camera"
>
	<Camera size={20} /> <span class="hidden sm:inline">Scan</span>
</button>

{#if open}
	<div
		class="fixed inset-0 z-50 flex flex-col bg-black/90 p-4"
		role="dialog"
		aria-label="Scan ear tag"
	>
		<div class="mb-3 flex items-center justify-between text-white">
			<p class="text-sm font-semibold">Point the camera at the tag barcode</p>
			<button
				type="button"
				class="btn btn-ghost text-white hover:bg-white/10"
				onclick={() => stop()}
			>
				<X size={18} /> Close
			</button>
		</div>
		{#if error}
			<p class="alert-error">{error}</p>
		{:else}
			<div class="relative mx-auto w-full max-w-lg overflow-hidden rounded-xl">
				<video bind:this={video} class="w-full" playsinline muted></video>
				<div
					class="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-lg border-4 border-hay-400/80"
				></div>
			</div>
		{/if}
	</div>
{/if}
