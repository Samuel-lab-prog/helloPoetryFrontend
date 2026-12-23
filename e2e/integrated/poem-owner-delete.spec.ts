import { expect, type Page, test } from '@playwright/test';

const API_URL = 'http://127.0.0.1:5101/api/v1';
const password = 'HelloPoetry-E2E-Only-2026';
const author = { email: 'e2e-author@hello-poetry.test', password };
const moderator = { email: 'e2e-moderator@hello-poetry.test', password };
const reader = { email: 'e2e-reader@hello-poetry.test', password };

async function signIn(page: Page, account: { email: string; password: string }) {
	await page.goto('/login');
	await page.getByLabel('Email').fill(account.email);
	await page.getByLabel('Password').fill(account.password);
	const response = page.waitForResponse(
		(request) =>
			request.request().method() === 'POST' &&
			new URL(request.url()).pathname === '/api/v1/auth/login',
	);
	await page.getByRole('button', { name: 'Sign in' }).click();
	expect((await response).status()).toBe(200);
	await expect(page).toHaveURL('/');
}

async function requestApi<T>(page: Page, method: 'POST' | 'PATCH', path: string, body: unknown) {
	return page.evaluate(
		async ({ apiUrl, requestMethod, requestPath, requestBody }) => {
			const csrfToken = document.cookie
				.split('; ')
				.find((cookie) => cookie.startsWith('csrf_token='))
				?.slice('csrf_token='.length);
			const response = await fetch(`${apiUrl}${requestPath}`, {
				method: requestMethod,
				credentials: 'include',
				headers: {
					'content-type': 'application/json',
					...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
				},
				body: JSON.stringify(requestBody),
			});
			return { status: response.status, body: await response.json() };
		},
		{ apiUrl: API_URL, requestMethod: method, requestPath: path, requestBody: body },
	) as Promise<{ status: number; body: T }>;
}

test('an author can delete their published poem and another user can no longer read it', async ({
	page,
	browser,
}) => {
	await signIn(page, author);
	const title = `Owner deletion E2E ${Date.now()}`;
	const created = await requestApi<{ id: number; slug: string; updatedAt: string }>(
		page,
		'POST',
		'/poems',
		{
			title,
			excerpt: `Disposable published poem ${title}`,
			content: `This published poem belongs to the author and is used only for ${title}.`,
			tags: ['owner-delete-e2e'],
			status: 'published',
			visibility: 'public',
			isCommentable: true,
		},
	);
	expect(created.status).toBe(201);

	const moderatorContext = await browser.newContext();
	const moderatorPage = await moderatorContext.newPage();
	await signIn(moderatorPage, moderator);
	const approved = await requestApi(
		moderatorPage,
		'PATCH',
		`/moderation/poems/${created.body.id}`,
		{
			expectedUpdatedAt: created.body.updatedAt,
			moderationStatus: 'approved',
		},
	);
	expect(approved.status).toBe(200);
	await moderatorContext.close();

	const readerContext = await browser.newContext();
	const readerPage = await readerContext.newPage();
	try {
		await signIn(readerPage, reader);
		const readable = await readerPage.evaluate(
			async ({ apiUrl, poemId }) => {
				const response = await fetch(`${apiUrl}/poems/${poemId}`, { credentials: 'include' });
				return response.status;
			},
			{ apiUrl: API_URL, poemId: created.body.id },
		);
		expect(readable).toBe(200);
		await readerPage.goto(`/poems/${created.body.slug}/${created.body.id}`);
		await expect(readerPage.getByRole('heading', { name: title })).toBeVisible();

		await page.goto(`/admin?mode=delete&poemId=${created.body.id}`);
		await expect(page.getByPlaceholder('Select a poem')).toHaveValue(title);
		const deleteResponse = page.waitForResponse(
			(response) =>
				response.request().method() === 'DELETE' &&
				new URL(response.url()).pathname === `/api/v1/poems/${created.body.id}`,
		);
		await page.getByRole('button', { name: 'Delete Poem' }).click();
		expect((await deleteResponse).status()).toBe(200);
		await expect(page.getByText('Your poem was deleted successfully.')).toBeVisible();

		const unavailable = await readerPage.evaluate(
			async ({ apiUrl, poemId }) => {
				const response = await fetch(`${apiUrl}/poems/${poemId}`, { credentials: 'include' });
				return response.status;
			},
			{ apiUrl: API_URL, poemId: created.body.id },
		);
		expect(unavailable).toBe(404);
		await readerPage.reload();
		await expect(readerPage.getByRole('heading', { name: title })).toHaveCount(0);
	} finally {
		await readerContext.close();
	}
});
