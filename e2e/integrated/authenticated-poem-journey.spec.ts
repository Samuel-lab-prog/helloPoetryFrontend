import { expect, type Page, test } from '@playwright/test';

const accounts = {
	author: {
		email: 'e2e-author@hello-poetry.test',
		password: 'HelloPoetry-E2E-Only-2026',
	},
	reader: {
		email: 'e2e-reader@hello-poetry.test',
		password: 'HelloPoetry-E2E-Only-2026',
	},
	moderator: {
		email: 'e2e-moderator@hello-poetry.test',
		password: 'HelloPoetry-E2E-Only-2026',
	},
};

function makeWaveFixture() {
	const sampleRate = 8_000;
	const sampleCount = sampleRate * 3;
	const buffer = Buffer.alloc(44 + sampleCount);
	buffer.write('RIFF', 0);
	buffer.writeUInt32LE(36 + sampleCount, 4);
	buffer.write('WAVE', 8);
	buffer.write('fmt ', 12);
	buffer.writeUInt32LE(16, 16);
	buffer.writeUInt16LE(1, 20);
	buffer.writeUInt16LE(1, 22);
	buffer.writeUInt32LE(sampleRate, 24);
	buffer.writeUInt32LE(sampleRate, 28);
	buffer.writeUInt16LE(1, 32);
	buffer.writeUInt16LE(8, 34);
	buffer.write('data', 36);
	buffer.writeUInt32LE(sampleCount, 40);
	buffer.fill(128, 44);
	return { name: 'reading.wav', mimeType: 'audio/wav', buffer };
}

async function signIn(page: Page, account: { email: string; password: string }) {
	await page.goto('/login');
	await page.getByLabel('Email').fill(account.email);
	await page.getByLabel('Password').fill(account.password);
	const loginResponse = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === '/api/v1/auth/login',
	);
	await page.getByRole('button', { name: 'Sign in' }).click();
	const response = await loginResponse;
	expect(response.status()).toBe(200);
	await expect(page).toHaveURL('/');
}

async function signOut(page: Page) {
	await page.goto('/my-profile');
	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page).toHaveURL(/\/login$/);
}

async function postApiStatus(page: Page, path: string, body: unknown) {
	return page.evaluate(
		async ({ apiPath, requestBody }) => {
			const csrfToken = decodeURIComponent(
				document.cookie
					.split('; ')
					.find((cookie) => cookie.startsWith('csrf_token='))
					?.slice('csrf_token='.length) ?? '',
			);
			const response = await fetch(`http://127.0.0.1:5101/api/v1${apiPath}`, {
				method: 'POST',
				credentials: 'include',
				headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
				body: JSON.stringify(requestBody),
			});
			return response.status;
		},
		{ apiPath: path, requestBody: body },
	);
}

test('prepared author publishes a poem that a second account can read and interact with', async ({
	page,
}) => {
	await signIn(page, accounts.author);

	const poemTitle = `E2E Poem ${Date.now()}`;
	const poemContent = 'A disposable poem created by the integrated end-to-end journey.';
	await page.goto('/poems/new');
	await page.getByLabel('Title').fill(poemTitle);
	await page.getByLabel('Summary').fill('A short summary for the integrated E2E poem.');
	await page.getByLabel('Content (Markdown)').fill(poemContent);
	await page.getByLabel('Status').selectOption('published');
	await page.locator('input[type="file"]').setInputFiles(makeWaveFixture());
	let failFirstAudioUpload = true;
	await page.route('http://127.0.0.1:9090/**', async (route) => {
		const request = route.request();
		if (failFirstAudioUpload && request.method() === 'POST') {
			failFirstAudioUpload = false;
			await route.fulfill({ status: 503, body: 'disposable upload failure' });
			return;
		}
		await route.continue();
	});

	const createResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === '/api/v1/poems',
	);
	await page.getByRole('button', { name: 'Create Poem' }).click();
	const createResponse = await createResponsePromise;
	expect(createResponse.status()).toBe(201);
	const createdPoem = (await createResponse.json()) as {
		id: number;
		slug: string;
		moderationStatus: string;
	};
	expect(createdPoem.id).toBeGreaterThan(0);
	expect(createdPoem.moderationStatus).toBe('pending');
	expect(
		await postApiStatus(page, `/poems/${createdPoem.id}/audio/upload-url`, {
			contentType: 'text/plain',
			contentLength: 100,
		}),
	).toBe(422);
	expect(
		await postApiStatus(page, `/poems/${createdPoem.id}/audio/upload-url`, {
			contentType: 'audio/wav',
			contentLength: 20_000_001,
		}),
	).toBe(422);
	await expect(page.getByText('Error uploading audio.')).toBeVisible();
	const audioUpdateResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'PATCH' &&
			new URL(response.url()).pathname === `/api/v1/poems/${createdPoem.id}/audio`,
	);
	await page.getByRole('button', { name: 'Retry audio upload' }).click();
	expect((await audioUpdateResponsePromise).status()).toBe(200);
	await page.unrouteAll();

	await signOut(page);
	await signIn(page, accounts.moderator);
	await page.goto('/admin/moderation');
	await expect(page.getByRole('heading', { name: poemTitle })).toBeVisible();
	const moderationResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'PATCH' &&
			new URL(response.url()).pathname === `/api/v1/moderation/poems/${createdPoem.id}`,
	);
	await page.getByRole('button', { name: 'Approve' }).click();
	expect((await moderationResponsePromise).ok()).toBeTruthy();

	await signOut(page);
	await signIn(page, accounts.reader);
	expect(
		await postApiStatus(page, `/poems/${createdPoem.id}/audio/upload-url`, {
			contentType: 'audio/wav',
			contentLength: 100,
		}),
	).toBe(403);
	const poemReadResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'GET' &&
			new URL(response.url()).pathname === `/api/v1/poems/${createdPoem.id}`,
	);
	await page.goto(`/poems/${createdPoem.slug}/${createdPoem.id}`);
	expect((await poemReadResponsePromise).status()).toBe(200);
	await expect(page.getByRole('heading', { name: poemTitle })).toBeVisible();
	await expect(page.getByText(poemContent)).toBeVisible();
	await expect
		.poll(() =>
			page
				.locator('audio')
				.evaluate(
					(element) =>
						Number.isFinite((element as HTMLAudioElement).duration) &&
						(element as HTMLAudioElement).duration > 0,
				),
		)
		.toBe(true);
	await page.getByRole('button', { name: 'Play audio' }).click();
	await expect(page.getByRole('button', { name: 'Pause audio' })).toBeVisible();
	const saveResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === `/api/v1/poems/${createdPoem.id}/save`,
	);
	await page.getByRole('button', { name: 'Save poem' }).click();
	expect((await saveResponsePromise).status()).toBe(200);
	await expect(page.getByRole('button', { name: 'Remove from saved' })).toBeVisible();
	await page.goto('/my-profile/saved-poems');
	await expect(page.getByRole('heading', { name: 'All saved poems' })).toBeVisible();
	await expect(page.getByText(poemTitle, { exact: true })).toBeVisible();
	await page.goto(`/poems/${createdPoem.slug}/${createdPoem.id}`);
	await page.getByRole('link', { name: 'Open immersive reading' }).click();
	await expect(page.getByText(poemContent)).toBeVisible();
	await page.goto(`/poems/${createdPoem.slug}/${createdPoem.id}`);

	const likeResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === `/api/v1/interactions/poems/${createdPoem.id}/like`,
	);
	await page.getByRole('button', { name: 'Like poem' }).click();
	expect((await likeResponsePromise).status()).toBe(201);
	await expect(page.getByRole('button', { name: 'Unlike poem' })).toBeVisible();

	const comment = 'A reader response from the isolated integrated E2E journey.';
	const commentResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === `/api/v1/interactions/poems/${createdPoem.id}/comments`,
	);
	await page.getByPlaceholder('Write a comment (1-3000 characters)').fill(comment);
	await page.getByRole('button', { name: 'Send comment' }).click();
	expect((await commentResponsePromise).status()).toBe(201);
	await expect(page.getByText(comment)).toBeVisible();
	const commentThread = page.locator('[id^="comment-"]').filter({ hasText: comment }).first();
	const likeCommentResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			/\/api\/v1\/interactions\/comments\/\d+\/like$/.test(new URL(response.url()).pathname),
	);
	await commentThread.getByRole('button', { name: 'Like comment' }).click();
	expect((await likeCommentResponsePromise).status()).toBe(201);
	await expect(commentThread.getByRole('button', { name: 'Unlike comment' })).toHaveAttribute(
		'aria-pressed',
		'true',
	);
	await expect(commentThread.getByLabel('1 like')).toBeVisible();
	await page.reload();
	await expect(page.getByText(comment)).toBeVisible();
	const reloadedCommentThread = page
		.locator('[id^="comment-"]')
		.filter({ hasText: comment })
		.first();
	await expect(
		reloadedCommentThread.getByRole('button', { name: 'Unlike comment' }),
	).toHaveAttribute('aria-pressed', 'true');

	const unlikeCommentResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'DELETE' &&
			/\/api\/v1\/interactions\/comments\/\d+\/like$/.test(new URL(response.url()).pathname),
	);
	await commentThread.getByRole('button', { name: 'Unlike comment' }).click();
	expect((await unlikeCommentResponsePromise).status()).toBe(204);
	await expect(commentThread.getByRole('button', { name: 'Like comment' })).toHaveAttribute(
		'aria-pressed',
		'false',
	);
	await expect(commentThread.getByLabel('0 likes')).toBeVisible();

	const reply = 'A disposable reply from the integrated journey.';
	await commentThread.getByRole('button', { name: 'Reply to comment' }).click();
	await commentThread.getByPlaceholder('Reply to comment').fill(reply);
	const replyResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === `/api/v1/interactions/poems/${createdPoem.id}/comments`,
	);
	const parentId = Number((await commentThread.getAttribute('id'))?.replace('comment-', ''));
	expect(parentId).toBeGreaterThan(0);
	const repliesResponsePromise = page.waitForResponse((response) => {
		const url = new URL(response.url());
		return (
			response.request().method() === 'GET' &&
			url.pathname === `/api/v1/interactions/poems/${createdPoem.id}/comments` &&
			url.searchParams.get('parentId') === String(parentId)
		);
	});
	await commentThread.getByRole('button', { name: 'Send reply' }).click();
	expect((await replyResponsePromise).status()).toBe(201);
	const repliesPage = (await (await repliesResponsePromise).json()) as {
		comments: Array<{ id: number; content: string }>;
	};
	const replyRecord = (await repliesPage).comments.find((item) => item.content === reply);
	expect(replyRecord).toBeDefined();
	const replyThread = page.locator(`#comment-${replyRecord?.id}`);
	await expect(replyThread).toBeVisible();
	const likeReplyResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			/\/api\/v1\/interactions\/comments\/\d+\/like$/.test(new URL(response.url()).pathname),
	);
	await replyThread.getByRole('button', { name: 'Like comment' }).click();
	expect((await likeReplyResponsePromise).status()).toBe(201);
	await expect(replyThread.getByRole('button', { name: 'Unlike comment' })).toHaveAttribute(
		'aria-pressed',
		'true',
	);
	await expect(replyThread.getByLabel('1 like')).toBeVisible();
	await page.reload();
	const reloadedRootThread = page.locator('[id^="comment-"]').filter({ hasText: comment }).first();
	await reloadedRootThread.getByRole('button', { name: 'View replies' }).click();
	const reloadedReplyThread = page.locator(`#comment-${replyRecord?.id}`);
	await expect(reloadedReplyThread).toBeVisible();
	await expect(reloadedReplyThread.getByRole('button', { name: 'Unlike comment' })).toHaveAttribute(
		'aria-pressed',
		'true',
	);
	const unlikeReplyResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'DELETE' &&
			/\/api\/v1\/interactions\/comments\/\d+\/like$/.test(new URL(response.url()).pathname),
	);
	await reloadedReplyThread.getByRole('button', { name: 'Unlike comment' }).click();
	expect((await unlikeReplyResponsePromise).status()).toBe(204);
	await expect(reloadedReplyThread.getByRole('button', { name: 'Like comment' })).toHaveAttribute(
		'aria-pressed',
		'false',
	);
	await expect(reloadedReplyThread.getByLabel('0 likes')).toBeVisible();

	await signOut(page);
	await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
	await page.goto('/my-profile');
	await expect(page.getByText('Sign in to view your profile', { exact: true })).toBeVisible();
	const storedAuthClient = await page.evaluate(() => {
		const raw = window.localStorage.getItem('auth-client');
		return raw ? (JSON.parse(raw).authClient ?? null) : null;
	});
	expect(storedAuthClient).toBeNull();
});
