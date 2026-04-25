<script lang="ts">
	import { onMount } from 'svelte';
	import type { JetstreamEvent } from './Firehose';

	let { snapshot, onemojiClick } = $props<{
		snapshot: Array<{ x: number; y: number; angle: number; emoji: string; event: JetstreamEvent }>;
		onemojiClick?: (event: JetstreamEvent) => void;
	}>();

	let canvas: HTMLCanvasElement;

	onMount(() => {
		const context = canvas.getContext('2d');
		if (!context) return;

		const width = window.innerWidth;
		const height = window.innerHeight;
		canvas.width = width;
		canvas.height = height;

		context.font = '30px serif';
		context.textAlign = 'center';
		context.textBaseline = 'middle';

		for (const item of snapshot) {
			context.save();
			context.translate(item.x, item.y);
			context.rotate(item.angle);
			context.fillText(item.emoji, 0, 0);
			context.restore();
		}
	});

	function handleClick(e: MouseEvent) {
		const rect = canvas.getBoundingClientRect();
		const mouseX = e.clientX - rect.left;
		const mouseY = e.clientY - rect.top;

		// Check distance to each emoji (they are roughly 30px square)
		for (const item of snapshot) {
			const dx = mouseX - item.x;
			const dy = mouseY - item.y;
			const distance = Math.sqrt(dx * dx + dy * dy);

			if (distance < 20) {
				// 20px radius hit area
				onemojiClick?.(item.event);
				break;
			}
		}
	}
</script>

<div class="frozen-box">
	<canvas
		bind:this={canvas}
		onclick={handleClick}
		onkeydown={(e) => e.key === 'Enter' && handleClick(e as unknown as MouseEvent)}
		role="button"
		tabindex="0"
		aria-label="Frozen emoji box"
	></canvas>
</div>

<style>
	.frozen-box {
		width: 100vw;
		height: 100vh;
		background: #f0f0f0;
		scroll-snap-align: start;
		scroll-snap-stop: always;
	}
	canvas {
		display: block;
		width: 100%;
		height: 100%;
		cursor: pointer;
	}
</style>
