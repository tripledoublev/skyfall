import type { JetstreamEvent } from './Firehose';

export const EVENT_EMOJIS: Record<string, string> = {
	'app.bsky.feed.post': '📝',
	'app.bsky.feed.like': '❤️',
	'app.bsky.feed.repost': '🔄',
	'app.bsky.graph.follow': '👤',
	'app.bsky.graph.block': '🚫',
	'app.bsky.feed.generator': '🤖',
	'app.bsky.graph.list': '📁',
	account: '🆕',
	identity: '🆔'
};

export function getEmojiForEvent(event: JetstreamEvent): string {
	if (event.kind === 'commit' && event.commit) {
		return EVENT_EMOJIS[event.commit.collection] || '📦';
	}
	return EVENT_EMOJIS[event.kind] || '❓';
}

export function getLabelForEvent(event: JetstreamEvent): string {
	if (event.kind === 'commit' && event.commit) {
		const parts = event.commit.collection.split('.');
		return parts[parts.length - 1];
	}
	return event.kind;
}
