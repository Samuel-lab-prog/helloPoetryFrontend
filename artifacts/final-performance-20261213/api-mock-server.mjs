import http from 'node:http';

const poem = {
	id: 101,
	title: 'Logged Out Test Poem',
	slug: 'logged-out-test-poem',
	excerpt: 'A public poem used by access-control tests.',
	content: 'A public poem body that should remain readable without signing in.',
	audioUrl: null,
	status: 'published',
	visibility: 'public',
	moderationStatus: 'approved',
	rejectionReason: null,
	isCommentable: true,
	createdAt: '2026-06-19T12:00:00.000Z',
	updatedAt: '2026-06-19T12:00:00.000Z',
	tags: [{ id: 1, name: 'public' }],
	author: { id: 11, name: 'Public Author', nickname: 'public-author', avatarUrl: null, status: 'active' },
	stats: { likesCount: 7, commentsCount: 2, likedByCurrentUser: false },
};
const poems = [
	{ ...poem, excerpt: 'A public poem visible on the logged-out home feed.' },
	{ ...poem, id: 102, title: 'Searched Logged Out Poem', slug: 'searched-logged-out-poem' },
];
const author = {
	id: 301,
	name: 'Logged Out Poet',
	nickname: 'logged-out-poet',
	bio: 'A public poet profile used by local performance measurements.',
	avatarUrl: null,
	role: 'author',
	status: 'active',
	stats: { poemsCount: 1, commentsCount: 0, friendsCount: 0 },
	isFriend: false,
	hasBlockedRequester: false,
	isBlockedByRequester: false,
	isFriendRequester: false,
	hasIncomingFriendRequest: false,
	poems,
};

http.createServer((req, res) => {
	const origin = req.headers.origin;
	if (origin === 'http://127.0.0.1:4197' || origin === 'http://127.0.0.1:4198') {
		res.setHeader('Access-Control-Allow-Origin', origin);
		res.setHeader('Access-Control-Allow-Credentials', 'true');
		res.setHeader('Access-Control-Allow-Headers', 'content-type,x-csrf-token');
		res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
		res.setHeader('Timing-Allow-Origin', origin);
	}
	res.setHeader('Vary', 'Origin');
	res.setHeader('Cache-Control', 'no-store');
	if (req.method === 'OPTIONS') {
		res.writeHead(204).end();
		return;
	}
	const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
	let body = {};
	let status = 200;
	if (pathname === '/api/v1/feed') body = [];
	else if (pathname === '/api/v1/poems') body = { poems, hasMore: false, nextCursor: null };
	else if (pathname === '/api/v1/poems/101') body = poem;
	else if (pathname === '/api/v1/interactions/poems/101/comments') {
		body = { comments: [], hasMore: false, nextCursor: null };
	} else if (pathname === '/api/v1/users/301/profile') body = author;
	else if (pathname.includes('/check-email') || pathname.includes('/check-nickname')) body = false;
	else if (pathname.endsWith('/notifications')) body = { notifications: [], hasMore: false, nextCursor: null };
	else if (pathname.endsWith('/friends/requests')) body = { received: [], sent: [] };
	else if (pathname.includes('/poems/')) {
		status = 404;
		body = { code: 'NOT_FOUND', message: 'Poem not found.' };
	}
	res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
	res.end(JSON.stringify(body));
}).listen(4199, '127.0.0.1');
