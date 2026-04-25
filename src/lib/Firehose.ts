export interface JetstreamEvent {
	did: string;
	time_us: number;
	kind: 'commit' | 'account' | 'identity';
	commit?: {
		rev: string;
		operation: 'create' | 'update' | 'delete';
		collection: string;
		rkey: string;
		record?: unknown;
	};
}
export type EventHandler = (event: JetstreamEvent) => void;

export class Firehose {
	private ws: WebSocket | null = null;
	private handlers: EventHandler[] = [];
	private url: string;

	constructor(url: string = 'wss://jetstream1.us-east.bsky.network/subscribe') {
		this.url = url;
	}

	connect() {
		console.log('Connecting to firehose:', this.url);
		this.ws = new WebSocket(this.url);

		this.ws.onopen = () => {
			console.log('Connected to Jetstream');
		};

		this.ws.onmessage = (event) => {
			try {
				const data: JetstreamEvent = JSON.parse(event.data);
				this.handlers.forEach((handler) => handler(data));
			} catch {
				// console.error('Error parsing event data', err);
			}
		};

		this.ws.onerror = (err) => {
			console.error('WebSocket error:', err);
		};

		this.ws.onclose = () => {
			console.log('WebSocket closed, reconnecting in 5s...');
			setTimeout(() => this.connect(), 5000);
		};
	}

	onEvent(handler: EventHandler) {
		this.handlers.push(handler);
	}

	disconnect() {
		if (this.ws) {
			this.ws.close();
			this.ws = null;
		}
		this.handlers = [];
	}
}
