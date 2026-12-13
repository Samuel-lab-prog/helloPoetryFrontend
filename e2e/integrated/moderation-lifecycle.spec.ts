import { expect, type Page, test } from '@playwright/test';

const accounts = {
	author: { email: 'e2e-author@hello-poetry.test', password: 'HelloPoetry-E2E-Only-2026' },
	moderator: { email: 'e2e-moderator@hello-poetry.test', password: 'HelloPoetry-E2E-Only-2026' },
};

async function signIn(page: Page, account: { email: string; password: string }) {
	await page.goto('/login');
	await page.getByLabel('Email').fill(account.email);
	await page.getByLabel('Password').fill(account.password);
	const login = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === '/api/v1/auth/login',
	);
	await page.getByRole('button', { name: 'Sign in' }).click();
	const response = await login;
	expect(response.status()).toBe(200);
	return (await response.json()) as { id: number; role: string; status: string };
}

async function signOut(page: Page) {
	await page.goto('/my-profile');
	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page).toHaveURL(/\/login$/);
}

async function createPublishedPoem(page: Page, title: string) {
	await page.goto('/poems/new');
	await page.getByLabel('Title').fill(title);
	await page.getByLabel('Summary').fill('A disposable poem for the moderation E2E.');
	await page
		.getByLabel('Content (Markdown)')
		.fill('Moderation lifecycle content for integrated E2E.');
	await page.getByLabel('Status').selectOption('published');
	const responsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === '/api/v1/poems',
	);
	await page.getByRole('button', { name: 'Create Poem' }).click();
	const response = await responsePromise;
	expect(response.status()).toBe(201);
	return (await response.json()) as { id: number; slug: string };
}

test('moderation can reject and remove published poems; author can edit a rejected publication', async ({
	page,
}) => {
	await signIn(page, accounts.author);
	const rejectedTitle = `Rejected E2E ${Date.now()}`;
	const rejectedPoem = await createPublishedPoem(page, rejectedTitle);
	await signOut(page);

	await signIn(page, accounts.moderator);
	await page.goto('/admin/moderation');
	const rejection = page.waitForResponse(
		(response) =>
			response.request().method() === 'PATCH' &&
			new URL(response.url()).pathname === `/api/v1/moderation/poems/${rejectedPoem.id}`,
	);
	await page.getByRole('heading', { name: rejectedTitle }).waitFor();
	const rejectedPoemCard = page
		.getByRole('heading', { name: rejectedTitle })
		.locator('xpath=ancestor::div[.//button[normalize-space()="Reject"]][1]');
	await rejectedPoemCard.getByRole('button', { name: 'Reject' }).click();
	await page
		.getByPlaceholder('Explain why this poem is being rejected')
		.fill('This test poem is intentionally rejected.');
	await page.getByRole('button', { name: 'Confirm rejection' }).click();
	expect((await rejection).ok()).toBeTruthy();
	await signOut(page);

	await signIn(page, accounts.author);
	await page.goto(`/admin?mode=update&poemId=${rejectedPoem.id}`);
	const rejectedPoemResponse = page.waitForResponse(
		(response) =>
			response.request().method() === 'GET' &&
			new URL(response.url()).pathname === `/api/v1/poems/${rejectedPoem.id}`,
	);
	await page.reload();
	expect(
		((await (await rejectedPoemResponse).json()) as { moderationStatus: string }).moderationStatus,
	).toBe('rejected');
	const revisedTitle = `${rejectedTitle} revised`;
	await expect(page.getByLabel('Title')).toBeEnabled();
	await page.getByLabel('Title').fill(revisedTitle);
	const update = page.waitForResponse(
		(response) =>
			response.request().method() === 'PUT' &&
			new URL(response.url()).pathname === `/api/v1/poems/${rejectedPoem.id}`,
	);
	await page.getByRole('button', { name: 'Update Poem' }).click();
	expect((await update).ok()).toBeTruthy();
	await expect(page.getByText('Poem updated')).toBeVisible();
	await signOut(page);

	await signIn(page, accounts.author);
	const removableTitle = `Removed E2E ${Date.now()}`;
	const removablePoem = await createPublishedPoem(page, removableTitle);
	await signOut(page);
	await signIn(page, accounts.moderator);
	await page.goto('/admin/moderation');
	const approval = page.waitForResponse(
		(response) =>
			response.request().method() === 'PATCH' &&
			new URL(response.url()).pathname === `/api/v1/moderation/poems/${removablePoem.id}`,
	);
	await page.getByRole('heading', { name: removableTitle }).waitFor();
	const removablePoemCard = page
		.getByRole('heading', { name: removableTitle })
		.locator('xpath=ancestor::div[.//button[normalize-space()="Approve"]][1]');
	await removablePoemCard.getByRole('button', { name: 'Approve' }).click();
	expect((await approval).ok()).toBeTruthy();
	await page.goto(`/poems/${removablePoem.slug}/${removablePoem.id}`);
	await page.getByRole('button', { name: 'Open moderation actions' }).click();
	await page.getByRole('menuitem', { name: 'Remove poem' }).click();
	await page
		.getByRole('textbox', { name: 'Reason' })
		.fill('Removed in the integrated moderation regression scenario.');
	const removal = page.waitForResponse(
		(response) =>
			response.request().method() === 'PATCH' &&
			new URL(response.url()).pathname === `/api/v1/moderation/poems/${removablePoem.id}`,
	);
	await page.getByRole('button', { name: 'Remove poem', exact: true }).click();
	expect((await removal).ok()).toBeTruthy();
	await expect(page.getByText('Poem removed')).toBeVisible();
	await signOut(page);
});

test('moderator sanctions suspend and ban a user and restrict poem creation', async ({
	page,
	browser,
}) => {
	const targetContext = await browser.newContext();
	const targetPage = await targetContext.newPage();
	const target = await signIn(targetPage, {
		email: 'e2e-reader@hello-poetry.test',
		password: 'HelloPoetry-E2E-Only-2026',
	});
	await signIn(page, accounts.moderator);
	await page.goto(`/authors/${target.id}`);

	await page.getByRole('button', { name: 'Open user moderation actions' }).click();
	await page.getByRole('menuitem', { name: 'Suspend user' }).click();
	await page
		.getByRole('textbox', { name: 'Reason' })
		.fill('Suspended for the integrated moderation scenario.');
	const suspension = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === `/api/v1/moderation/suspend/${target.id}`,
	);
	await page.getByRole('button', { name: 'Suspend user', exact: true }).click();
	expect((await suspension).ok()).toBeTruthy();

	const blockedPoemCreateStatus = await targetPage.evaluate(async () => {
		const csrfToken = decodeURIComponent(
			document.cookie
				.split('; ')
				.find((cookie) => cookie.startsWith('csrf_token='))
				?.slice('csrf_token='.length) ?? '',
		);
		const response = await fetch('http://127.0.0.1:5101/api/v1/poems', {
			method: 'POST',
			credentials: 'include',
			headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
			body: JSON.stringify({
				title: `Sanctioned E2E ${Date.now()}`,
				excerpt: 'Must not be created while sanctioned.',
				content: 'An integrated test of a suspended account.',
				status: 'draft',
				visibility: 'private',
				isCommentable: false,
			}),
		});
		return response.status;
	});
	expect(blockedPoemCreateStatus).toBe(403);

	await page.reload();
	await page.getByRole('button', { name: 'Open user moderation actions' }).click();
	await page.getByRole('menuitem', { name: 'Unsuspend user' }).click();
	const unsuspension = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === `/api/v1/moderation/unsuspend/${target.id}`,
	);
	await page.getByRole('button', { name: 'Unsuspend user', exact: true }).click();
	expect((await unsuspension).status()).toBe(200);

	await page.getByRole('button', { name: 'Open user moderation actions' }).click();
	await page.getByRole('menuitem', { name: 'Ban user' }).click();
	await page
		.getByRole('textbox', { name: 'Reason' })
		.fill('Banned for the integrated moderation scenario.');
	const ban = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === `/api/v1/moderation/ban/${target.id}`,
	);
	await page.getByRole('button', { name: 'Ban user', exact: true }).click();
	expect((await ban).ok()).toBeTruthy();
	const bannedPoemCreateStatus = await targetPage.evaluate(async () => {
		const csrfToken = decodeURIComponent(
			document.cookie
				.split('; ')
				.find((cookie) => cookie.startsWith('csrf_token='))
				?.slice('csrf_token='.length) ?? '',
		);
		const response = await fetch('http://127.0.0.1:5101/api/v1/poems', {
			method: 'POST',
			credentials: 'include',
			headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
			body: JSON.stringify({
				title: `Banned E2E ${Date.now()}`,
				excerpt: 'Must not be created while banned.',
				content: 'An integrated test of a banned account.',
				status: 'draft',
				visibility: 'private',
				isCommentable: false,
			}),
		});
		return response.status;
	});
	expect(bannedPoemCreateStatus).toBe(401);

	await page.reload();
	await page.getByRole('button', { name: 'Open user moderation actions' }).click();
	await page.getByRole('menuitem', { name: 'Unban user' }).click();
	const unban = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === `/api/v1/moderation/unban/${target.id}`,
	);
	await page.getByRole('button', { name: 'Unban user', exact: true }).click();
	expect((await unban).status()).toBe(200);
	await targetContext.close();
});
