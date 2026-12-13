import { expect, type Page, test } from '@playwright/test';

const author = { email: 'e2e-author@hello-poetry.test', password: 'HelloPoetry-E2E-Only-2026' };
const reader = { email: 'e2e-reader@hello-poetry.test', password: 'HelloPoetry-E2E-Only-2026' };
const moderator = {
	email: 'e2e-moderator@hello-poetry.test',
	password: 'HelloPoetry-E2E-Only-2026',
};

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
	return (await response.json()) as { id: number };
}

async function signOut(page: Page) {
	await page.goto('/my-profile');
	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page).toHaveURL(/\/login$/);
}

test('a poem dedication notifies its recipient, who can read and remove the notification', async ({
	page,
}) => {
	await signIn(page, author);
	const poemTitle = `Mention E2E ${Date.now()}`;
	await page.goto('/poems/new');
	await page.getByLabel('Title').fill(poemTitle);
	await page.getByLabel('Summary').fill('A poem for the notification journey.');
	await page.getByLabel('Content (Markdown)').fill('The reader is dedicated to this poem.');
	const recipientInput = page.getByPlaceholder('Search users to dedicate to');
	const usersResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'GET' &&
			new URL(response.url()).pathname === '/api/v1/users/preview',
	);
	await recipientInput.fill('e2e_reader');
	const usersResponse = await usersResponsePromise;
	const usersBody = await usersResponse.text();
	expect(usersResponse.status(), usersBody).toBe(200);
	const preview = JSON.parse(usersBody) as { users: { nickname: string }[] };
	expect(preview.users.map((user) => user.nickname)).toContain('e2e_reader');
	await page.getByRole('option', { name: '@e2e_reader' }).click();
	await page.getByLabel('Status').selectOption('published');
	const createResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === '/api/v1/poems',
	);
	await page.getByRole('button', { name: 'Create Poem' }).click();
	const createResponse = await createResponsePromise;
	expect(createResponse.status()).toBe(201);
	const poem = (await createResponse.json()) as {
		id: number;
	};
	await signOut(page);
	await signIn(page, moderator);
	await page.goto('/admin/moderation');
	const moderationResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'PATCH' &&
			new URL(response.url()).pathname === `/api/v1/moderation/poems/${poem.id}`,
	);
	await page.getByRole('heading', { name: poemTitle }).waitFor();
	const poemCard = page
		.getByRole('heading', { name: poemTitle })
		.locator('xpath=ancestor::div[.//button[normalize-space()="Approve"]][1]');
	await poemCard.getByRole('button', { name: 'Approve' }).click();
	expect((await moderationResponsePromise).ok()).toBeTruthy();
	await signOut(page);

	await signIn(page, reader);
	await page.goto('/notifications');
	const mentionText = `The poem ${poemTitle} was dedicated to you by e2e_author`;
	await expect(page.getByText(mentionText, { exact: true })).toBeVisible();
	const markReadResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'PATCH' &&
			/\/api\/v1\/notifications\/\d+\/read$/.test(new URL(response.url()).pathname),
	);
	await page.getByText(mentionText, { exact: true }).click();
	expect((await markReadResponsePromise).status()).toBe(200);
	await page.goto('/notifications');
	await expect(page.getByText(mentionText, { exact: true })).toBeVisible();
	await page.getByText(mentionText, { exact: true }).hover();
	const deleteResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'DELETE' &&
			/\/api\/v1\/notifications\/\d+$/.test(new URL(response.url()).pathname),
	);
	await page.getByRole('button', { name: 'Delete notification' }).click();
	expect((await deleteResponsePromise).status()).toBe(200);
	await expect(page.getByText(mentionText, { exact: true })).toHaveCount(0);
	await signOut(page);
});

test('an approved poem mention notifies the mentioned account', async ({ page, browser }) => {
	const readerContext = await browser.newContext();
	const readerPage = await readerContext.newPage();
	const mentionedUserId = (await signIn(readerPage, reader)).id;
	await readerContext.close();
	const authorId = (await signIn(page, author)).id;
	const poemTitle = `Poem mention E2E ${Date.now()}`;
	await page.goto('/');
	const csrfToken = await page.evaluate(() =>
		decodeURIComponent(
			document.cookie
				.split('; ')
				.find((cookie) => cookie.startsWith('csrf_token='))
				?.slice('csrf_token='.length) ?? '',
		),
	);
	const poemResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === '/api/v1/poems',
	);
	await page.evaluate(
		async ({ title, mentionedUserId, csrf }) => {
			const response = await fetch('http://127.0.0.1:5101/api/v1/poems', {
				method: 'POST',
				credentials: 'include',
				headers: { 'content-type': 'application/json', 'x-csrf-token': csrf },
				body: JSON.stringify({
					title,
					excerpt: 'A poem mentioning another account.',
					content: 'Mention notification integrated test.',
					status: 'published',
					visibility: 'public',
					isCommentable: true,
					mentionedUserIds: [mentionedUserId],
				}),
			});
			if (!response.ok) throw new Error(`Poem create returned ${response.status}`);
		},
		{ title: poemTitle, mentionedUserId, csrf: csrfToken },
	);
	const poemResponse = await poemResponsePromise;
	expect(poemResponse.status()).toBe(201);
	const poem = (await poemResponse.json()) as { id: number };
	expect(authorId).toBeGreaterThan(0);
	await signOut(page);

	await signIn(page, moderator);
	await page.goto('/admin/moderation');
	const approval = page.waitForResponse(
		(response) =>
			response.request().method() === 'PATCH' &&
			new URL(response.url()).pathname === `/api/v1/moderation/poems/${poem.id}`,
	);
	await page.getByRole('heading', { name: poemTitle }).waitFor();
	const poemCard = page
		.getByRole('heading', { name: poemTitle })
		.locator('xpath=ancestor::div[.//button[normalize-space()="Approve"]][1]');
	await poemCard.getByRole('button', { name: 'Approve' }).click();
	expect((await approval).ok()).toBeTruthy();
	await signOut(page);

	await signIn(page, reader);
	await page.goto('/notifications');
	const mentionText = `e2e_author mentioned you in the poem ${poemTitle}`;
	await expect(page.getByText(mentionText, { exact: true })).toBeVisible();
	await signOut(page);
});
