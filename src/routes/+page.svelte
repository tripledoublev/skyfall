
<script lang="ts">
	import { onMount } from 'svelte';
	import { Firehose, type JetstreamEvent } from '$lib/Firehose';
	import PhysicsEngine from '$lib/PhysicsEngine.svelte';
	import FrozenBox from '$lib/FrozenBox.svelte';
	import { getEmojiForEvent, getLabelForEvent } from '$lib/EmojiMapper';
	import { ExternalLink, X, ArrowDown, Info, Activity, History } from 'lucide-svelte';

	let physics: PhysicsEngine;
	let selectedEvent = $state<JetstreamEvent | null>(null);
	let history = $state<
		Array<{
			id: number;
			snapshot: Array<{
				x: number;
				y: number;
				angle: number;
				emoji: string;
				event: JetstreamEvent;
			}>;
		}>
	>([]);
	let boxIdCounter = 0;

	// Stats
	let totalEvents = $state(0);
	let stats = $state<Record<string, number>>({
		posts: 0,
		likes: 0,
		reposts: 0,
		follows: 0,
		other: 0
	});
	let eps = $state(0);
	let lastSecondEvents = 0;

	// UI State
	let activeTab = $state<'none' | 'about' | 'events'>('none');
	let isAtBottom = $state(false);

	onMount(() => {
		const firehose = new Firehose();

		// EPS calculation
		const interval = setInterval(() => {
			eps = lastSecondEvents;
			lastSecondEvents = 0;
		}, 1000);

		const handleScroll = () => {
			const scrollPos = window.scrollY + window.innerHeight;
			const threshold = document.documentElement.scrollHeight - 50;
			isAtBottom = scrollPos >= threshold;
		};

		window.addEventListener('scroll', handleScroll);

		firehose.onEvent((event) => {
			totalEvents++;
			lastSecondEvents++;

			if (event.kind === 'commit' && event.commit) {
				const coll = event.commit.collection;
				if (coll === 'app.bsky.feed.post') stats.posts++;
				else if (coll === 'app.bsky.feed.like') stats.likes++;
				else if (coll === 'app.bsky.feed.repost') stats.reposts++;
				else if (coll === 'app.bsky.graph.follow') stats.follows++;
				else stats.other++;

				if (event.commit.operation === 'create') {
					physics?.addEmoji(event);
				}
			} else {
				stats.other++;
				physics?.addEmoji(event);
			}
		});
		firehose.connect();

		return () => {
			firehose.disconnect();
			clearInterval(interval);
			window.removeEventListener('scroll', handleScroll);
		};
	});

	function handleEmojiClick(event: JetstreamEvent) {
		selectedEvent = event;
	}

	function handleFull() {
		const snapshot = physics.getSnapshot();
		if (snapshot.length > 0) {
			history = [{ id: boxIdCounter++, snapshot }, ...history];
			physics.clear();
		}
	}

	function scrollToNext() {
		if (isAtBottom) {
			window.scrollTo({ top: 0, behavior: 'smooth' });
			return;
		}

		const currentScroll = window.scrollY;
		const vh = window.innerHeight;
		// Calculate next 100vh mark precisely
		const nextTarget = (Math.floor((currentScroll + 10) / vh) + 1) * vh;

		window.scrollTo({
			top: nextTarget,
			behavior: 'smooth'
		});
	}

	function getExternalLink(event: JetstreamEvent): string {
		const did = event.did;
		if (event.kind === 'commit' && event.commit) {
			const collection = event.commit.collection;
			const rkey = event.commit.rkey;

			if (collection === 'app.bsky.feed.post') {
				return `https://bsky.app/profile/${did}/post/${rkey}`;
			}
			return `https://pdsls.dev/at/${did}/${collection}/${rkey}`;
		}
		return `https://bsky.app/profile/${did}`;
	}
</script>

<main>
	<div class="nav-container">
		<div class="nav-pill">
			<button
				class="nav-btn"
				class:active={activeTab === 'about'}
				onclick={() => (activeTab = activeTab === 'about' ? 'none' : 'about')}
			>
				<Info size={18} />
				<span>About</span>
			</button>

			<button
				class="nav-btn"
				class:active={activeTab === 'events'}
				onclick={() => (activeTab = activeTab === 'events' ? 'none' : 'events')}
			>
				<Activity size={18} />
				<span>{totalEvents.toLocaleString()} Events</span>
			</button>

			<button class="nav-btn history-btn" onclick={scrollToNext}>
				<History size={18} />
				<span>{history.length} Snapshots</span>
				<div class="arrow-icon {isAtBottom ? 'rotate' : 'bounce'}">
					<ArrowDown size={14} />
				</div>
			</button>
		</div>

		{#if activeTab === 'about'}
			<div class="panel about-panel">
				<h3>What is skyfall?</h3>
				<p>
					A live visualization of the <strong>Bluesky Firehose</strong>. Every emoji falling is a
					real event happening right now on the AT protocol.
				</p>
				<p><strong>Interactive</strong>: You can click emojis to see the raw data and original post.</p>
				<p>
					Infinite Persistence: Once the screen reaches capacity (roughly 3,000–8,000 events
					depending on your screen size), we take a static <strong>snapshot</strong> of the pile and
					move it into the scrollable history below, making room for new live events.
				</p>
			</div>
		{/if}

		{#if activeTab === 'events'}
			<div class="panel stats-panel">
				<div class="eps-meter">
					<span class="eps-value">{eps}</span>
					<span class="eps-label">events / sec</span>
				</div>
				<div class="stats-grid">
					<div class="stat-item">
						<span class="stat-emoji">📝</span>
						<span class="stat-count">{stats.posts.toLocaleString()}</span>
						<span class="stat-name">Posts</span>
					</div>
					<div class="stat-item">
						<span class="stat-emoji">❤️</span>
						<span class="stat-count">{stats.likes.toLocaleString()}</span>
						<span class="stat-name">Likes</span>
					</div>
					<div class="stat-item">
						<span class="stat-emoji">🔄</span>
						<span class="stat-count">{stats.reposts.toLocaleString()}</span>
						<span class="stat-name">Reposts</span>
					</div>
					<div class="stat-item">
						<span class="stat-emoji">👤</span>
						<span class="stat-count">{stats.follows.toLocaleString()}</span>
						<span class="stat-name">Follows</span>
					</div>
				</div>
			</div>
		{/if}
	</div>

	{#if selectedEvent}
		<div
			class="modal-backdrop"
			onclick={() => (selectedEvent = null)}
			onkeydown={(e) => e.key === 'Escape' && (selectedEvent = null)}
			role="button"
			tabindex="0"
		>
			<div class="modal" onclick={(e) => e.stopPropagation()} role="none">
				<header>
					<span class="emoji">{getEmojiForEvent(selectedEvent)}</span>
					<h2>{getLabelForEvent(selectedEvent)}</h2>
					<button class="close" onclick={() => (selectedEvent = null)}>
						<X size={20} />
					</button>
				</header>

				<div class="content">
					<div class="field">
						<span class="label">Actor DID</span>
						<code>{selectedEvent.did}</code>
					</div>

					{#if selectedEvent.commit}
						<div class="field">
							<span class="label">Collection</span>
							<code>{selectedEvent.commit.collection}</code>
						</div>

						{#if selectedEvent.commit.record}
							<div class="field">
								<span class="label">Record Content</span>
								<pre>{JSON.stringify(selectedEvent.commit.record, null, 2)}</pre>
							</div>
						{/if}
					{/if}

					<!-- svelte-ignore svelte/no-navigation-without-resolve -->
					<a
						href={getExternalLink(selectedEvent)}
						target="_blank"
						rel="noopener noreferrer"
						class="external-link"
					>
						View on Bsky/PDS <ExternalLink size={16} />
					</a>
				</div>
			</div>
		</div>
	{/if}

	<section class="live-physics">
		<div class="header-overlay">
			<h1>skyfall</h1>
			<p>Total Events: {totalEvents.toLocaleString()}</p>
		</div>
		<PhysicsEngine bind:this={physics} onemojiClick={handleEmojiClick} onfull={handleFull} />
	</section>

	<div class="history">
		{#each history as box (box.id)}
			<FrozenBox snapshot={box.snapshot} onemojiClick={handleEmojiClick} />
		{/each}
	</div>
</main>

<style>
	@import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@300..700&display=swap');

	:global(html) {
		scroll-snap-type: y mandatory;
	}

	:global(body) {
		margin: 0;
		padding: 0;
		font-family: 'Fredoka', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica,
			Arial, sans-serif;
		background: #f0f0f0;
		overflow-x: hidden;
	}

	main {
		width: 100vw;
		display: flex;
		flex-direction: column;
	}

	.nav-container {
		position: fixed;
		bottom: 20px;
		left: 50%;
		transform: translateX(-50%);
		z-index: 1000;
		display: flex;
		flex-direction: column-reverse;
		align-items: center;
		gap: 12px;
		width: 90%;
		max-width: 600px;
	}

	.nav-pill {
		background: rgba(255, 255, 255, 0.9);
		backdrop-filter: blur(10px);
		padding: 6px;
		border-radius: 50px;
		box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
		display: flex;
		gap: 4px;
		border: 1px solid rgba(255, 255, 255, 0.5);
	}

	.nav-btn {
		background: none;
		border: none;
		padding: 8px 16px;
		border-radius: 40px;
		display: flex;
		align-items: center;
		gap: 8px;
		cursor: pointer;
		color: #555;
		font-weight: 600;
		font-size: 0.9rem;
		transition: all 0.2s;
		white-space: nowrap;
	}

	.nav-btn:hover {
		background: rgba(0, 0, 0, 0.05);
	}

	.nav-btn.active {
		background: #333;
		color: white;
	}

	.history-btn {
		color: #0085ff;
	}

	.arrow-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		transition: transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
	}

	.arrow-icon.bounce {
		animation: arrow-bounce 2s infinite;
	}

	.arrow-icon.rotate {
		transform: rotate(180deg);
	}

	@keyframes arrow-bounce {
		0%,
		20%,
		50%,
		80%,
		100% {
			transform: translateY(0);
		}
		40% {
			transform: translateY(-4px);
		}
		60% {
			transform: translateY(-2px);
		}
	}

	.panel {
		background: rgba(255, 255, 255, 0.95);
		backdrop-filter: blur(10px);
		border-radius: 16px;
		padding: 20px;
		box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
		width: 100%;
		border: 1px solid rgba(0, 0, 0, 0.05);
	}

	.about-panel h3 {
		margin-top: 0;
		font-size: 1.1rem;
	}

	.about-panel p {
		font-size: 0.9rem;
		line-height: 1.5;
		color: #444;
	}

	.stats-panel {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}

	.eps-meter {
		text-align: center;
		border-bottom: 1px solid #eee;
		padding-bottom: 15px;
	}

	.eps-value {
		font-size: 2.5rem;
		font-weight: 800;
		color: #333;
		display: block;
		line-height: 1;
	}

	.eps-label {
		font-size: 0.8rem;
		color: #888;
		text-transform: uppercase;
		letter-spacing: 1px;
	}

	.stats-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 12px;
	}

	.stat-item {
		background: white;
		padding: 12px;
		border-radius: 12px;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
	}

	.stat-emoji {
		font-size: 1.2rem;
	}

	.stat-count {
		font-weight: 700;
		font-size: 1.1rem;
		color: #333;
	}

	.stat-name {
		font-size: 0.7rem;
		color: #999;
		text-transform: uppercase;
	}

	.live-physics {
		height: 100vh;
		width: 100vw;
		position: relative;
		background: #f0f0f0;
		flex-shrink: 0;
		scroll-snap-align: start;
		scroll-snap-stop: always;
	}

	.header-overlay {
		position: absolute;
		top: 20px;
		left: 20px;
		z-index: 10;
		background: rgba(255, 255, 255, 0.8);
		padding: 12px 20px;
		border-radius: 12px;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
		pointer-events: none;
	}

	.header-overlay h1 {
		margin: 0;
		font-size: 1.5rem;
		color: #333;
	}

	.header-overlay p {
		margin: 4px 0 0 0;
		font-size: 0.9rem;
		color: #666;
	}

	.history {
		display: flex;
		flex-direction: column;
	}

	.modal-backdrop {
		position: fixed;
		top: 0;
		left: 0;
		width: 100vw;
		height: 100vh;
		background: rgba(0, 0, 0, 0.4);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 2000;
		pointer-events: auto;
	}

	.modal {
		background: white;
		width: 90%;
		max-width: 500px;
		max-height: 80vh;
		border-radius: 12px;
		box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	header {
		padding: 16px;
		border-bottom: 1px solid #eee;
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.emoji {
		font-size: 2rem;
	}

	h2 {
		margin: 0;
		font-size: 1.25rem;
		text-transform: capitalize;
	}

	.close {
		margin-left: auto;
		background: none;
		border: none;
		cursor: pointer;
		color: #999;
	}

	.content {
		padding: 16px;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.label {
		font-size: 0.75rem;
		font-weight: 600;
		color: #999;
		text-transform: uppercase;
	}

	code {
		background: #f5f5f5;
		padding: 4px 8px;
		border-radius: 4px;
		font-size: 0.85rem;
		word-break: break-all;
	}

	pre {
		background: #f5f5f5;
		padding: 12px;
		border-radius: 4px;
		font-size: 0.75rem;
		margin: 0;
		overflow-x: auto;
		max-height: 200px;
	}

	.external-link {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		background: #0085ff;
		color: white;
		text-decoration: none;
		padding: 12px;
		border-radius: 8px;
		font-weight: 600;
	}
</style>
