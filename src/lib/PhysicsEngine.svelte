<script lang="ts">
	import { onMount } from 'svelte';
	import Matter from 'matter-js';
	import type { JetstreamEvent } from './Firehose';
	import { getEmojiForEvent } from './EmojiMapper';

	let { onemojiClick, onfull } = $props<{
		onemojiClick?: (event: JetstreamEvent) => void;
		onfull?: () => void;
	}>();

	let canvas: HTMLCanvasElement;
	let engine: Matter.Engine;
	let render: Matter.Render;
	let runner: Matter.Runner;

	const width = typeof window !== 'undefined' ? window.innerWidth : 800;
	const height = typeof window !== 'undefined' ? window.innerHeight : 600;

	// Track bodies and their associated events
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const bodiesToEvents = new Map<Matter.Body, JetstreamEvent>();

	onMount(() => {
		engine = Matter.Engine.create();

		render = Matter.Render.create({
			canvas: canvas,
			engine: engine,
			options: {
				width: width,
				height: height,
				wireframes: false,
				background: 'transparent'
			}
		});

		// Custom drawing for emojis
		Matter.Events.on(render, 'afterRender', () => {
			const context = canvas.getContext('2d');
			if (!context) return;

			const bodies = Matter.Composite.allBodies(engine.world);

			context.font = '30px serif';
			context.textAlign = 'center';
			context.textBaseline = 'middle';

			for (const body of bodies) {
				if (body.isStatic) continue; // Skip boundaries

				const event = bodiesToEvents.get(body);
				if (!event) continue;

				const emoji = getEmojiForEvent(event);

				context.save();
				context.translate(body.position.x, body.position.y);
				context.rotate(body.angle);
				context.fillText(emoji, 0, 0);
				context.restore();
			}
		});

		// Boundaries
		const thickness = 60;
		const ground = Matter.Bodies.rectangle(width / 2, height + thickness / 2, width, thickness, {
			isStatic: true
		});
		const leftWall = Matter.Bodies.rectangle(-thickness / 2, height / 2, thickness, height, {
			isStatic: true
		});
		const rightWall = Matter.Bodies.rectangle(
			width + thickness / 2,
			height / 2,
			thickness,
			height,
			{ isStatic: true }
		);

		Matter.Composite.add(engine.world, [ground, leftWall, rightWall]);

		runner = Matter.Runner.create();
		Matter.Runner.run(runner, engine);
		Matter.Render.run(render);

		// Mouse control for interaction
		const mouse = Matter.Mouse.create(render.canvas);

		// Disable mousewheel to allow page scrolling
		mouse.element.removeEventListener(
			'mousewheel',
			(mouse as unknown as { mousewheel: EventListener }).mousewheel
		);
		mouse.element.removeEventListener(
			'DOMMouseScroll',
			(mouse as unknown as { mousewheel: EventListener }).mousewheel
		);

		const mouseConstraint = Matter.MouseConstraint.create(engine, {
			mouse: mouse,
			constraint: {
				stiffness: 0.2,
				render: { visible: false }
			}
		});
		Matter.Composite.add(engine.world, mouseConstraint);

		// Click handler
		Matter.Events.on(mouseConstraint, 'mousedown', () => {
			const body = mouseConstraint.body;
			if (body && bodiesToEvents.has(body)) {
				onemojiClick?.(bodiesToEvents.get(body)!);
			}
		});

		// Monitor for "full" screen
		const interval = setInterval(checkFull, 2000);

		return () => {
			clearInterval(interval);
			Matter.Render.stop(render);
			Matter.Runner.stop(runner);
			Matter.Engine.clear(engine);
		};
	});

	function checkFull() {
		if (!engine) return;
		const bodies = Matter.Composite.allBodies(engine.world).filter((b) => !b.isStatic);
		if (bodies.length === 0) return;

		// Calculate a dynamic target count based on screen size
		// Assuming emoji is roughly 30x30 and packing density is ~199% (extreme overlap)
		const emojiArea = 30 * 30;
		const screenArea = width * height;
		const dynamicTarget = Math.floor((screenArea / emojiArea) * 1.99);

		// Performance cap raised to 8000 to accommodate extreme density
		const maxBodies = Math.min(Math.max(dynamicTarget, 1500), 8000);

		// Height-based trigger: Top 5% of the screen (extreme density)
		const topThreshold = height * 0.05;
		const highStableBodies = bodies.filter(
			(b) => b.position.y < topThreshold && Math.abs(b.velocity.y) < 0.1
		).length;

		// Trigger "full" if the extreme pile reaches the very top (requires 50+ stable bodies)
		// or if we hit the calculated 199% capacity.
		if (highStableBodies > 50 || bodies.length > maxBodies) {
			onfull?.();
		}
	}

	export function getSnapshot() {
		if (!engine) return [];
		const bodies = Matter.Composite.allBodies(engine.world).filter((b) => !b.isStatic);
		return bodies.map((b) => ({
			x: b.position.x,
			y: b.position.y,
			angle: b.angle,
			emoji: getEmojiForEvent(bodiesToEvents.get(b)!),
			event: bodiesToEvents.get(b)!
		}));
	}

	export function clear() {
		if (!engine) return;
		const bodies = Matter.Composite.allBodies(engine.world).filter((b) => !b.isStatic);
		Matter.Composite.remove(engine.world, bodies);
		bodiesToEvents.clear();
	}

	export function addEmoji(event: JetstreamEvent) {
		if (!engine) return;

		const x = Math.random() * width;
		const y = -50;

		// Create a body for the emoji
		const body = Matter.Bodies.rectangle(x, y, 30, 30, {
			restitution: 0.5,
			friction: 0.1,
			angle: Math.random() * Math.PI
		});

		bodiesToEvents.set(body, event);
		Matter.Composite.add(engine.world, body);
	}
</script>

<canvas bind:this={canvas}></canvas>

<style>
	canvas {
		display: block;
		width: 100%;
		height: 100%;
		background: transparent;
	}
</style>
