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
};

async function signIn(page: Page, account: { email: string; password: string }) {
	await page.goto('/login');
	await page.getByLabel('Email').fill(account.email);
	await page.getByLabel('Password').fill(account.password);
	const loginResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === '/api/v1/auth/login',
	);
	await page.getByRole('button', { name: 'Sign in' }).click();
	const response = await loginResponsePromise;
	expect(response.status()).toBe(200);
	return (await response.json()) as { id: number };
}

async function signOut(page: Page) {
	await page.goto('/my-profile');
	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page).toHaveURL(/\/login$/);
}

test('profile editing and collection management persist a draft poem', async ({ page }) => {
	const author = await signIn(page, accounts.author);
	const poemTitle = `Collection E2E ${Date.now()}`;

	await page.goto('/poems/new');
	await page.getByLabel('Title').fill(poemTitle);
	await page.getByLabel('Summary').fill('A draft used in the collection journey.');
	await page.getByLabel('Content (Markdown)').fill('Disposable collection flow content.');
	await page.getByLabel('Status').selectOption('draft');
	const createPoemResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === '/api/v1/poems',
	);
	await page.getByRole('button', { name: 'Create Poem' }).click();
	const createPoemResponse = await createPoemResponsePromise;
	expect(createPoemResponse.status()).toBe(201);

	await page.goto('/my-profile');
	await page.getByRole('button', { name: 'Edit profile' }).click();
	const updatedBio = `Profile E2E bio ${Date.now()}`;
	await page.getByPlaceholder('Bio').fill(updatedBio);
	const updateProfileResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'PATCH' &&
			new URL(response.url()).pathname === `/api/v1/users/${author.id}`,
	);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	expect((await updateProfileResponsePromise).status()).toBe(200);
	await expect(page.getByText(updatedBio, { exact: true })).toBeVisible();
	await page.goto('/my-profile/collections');

	const collectionName = `E2E collection ${Date.now()}`;
	await page.getByLabel('Collection name').fill(collectionName);
	await page
		.getByLabel('Collection description')
		.fill('Created and populated in the disposable E2E.');
	const createCollectionResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === '/api/v1/poems/collections',
	);
	await page.getByRole('button', { name: 'Create collection' }).click();
	expect((await createCollectionResponsePromise).status()).toBe(200);
	await expect(page.getByText(collectionName, { exact: true })).toBeVisible();

	const poemSelector = page.getByPlaceholder('Select a poem');
	await poemSelector.fill(poemTitle);
	await page.getByRole('option', { name: poemTitle }).click();
	const addPoemResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			/^\/api\/v1\/poems\/collections\/\d+\/items$/.test(new URL(response.url()).pathname),
	);
	await page.getByRole('button', { name: 'Add poem to collection' }).click();
	expect((await addPoemResponsePromise).status()).toBe(200);
	await expect(page.getByText(poemTitle, { exact: true })).toHaveCount(1);

	const removeItemResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'DELETE' &&
			/^\/api\/v1\/poems\/collections\/\d+\/items$/.test(new URL(response.url()).pathname),
	);
	await page.getByRole('button', { name: 'Remove poem from collection' }).click();
	expect((await removeItemResponsePromise).status()).toBe(200);
	await expect(page.getByText('0 Poems', { exact: true })).toBeVisible();

	const deleteCollectionResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'DELETE' &&
			/^\/api\/v1\/poems\/collections\/\d+$/.test(new URL(response.url()).pathname),
	);
	await page.getByRole('button', { name: 'Delete collection' }).click();
	expect((await deleteCollectionResponsePromise).status()).toBe(200);
	await expect(page.getByText(collectionName, { exact: true })).toHaveCount(0);
	await signOut(page);
});

test('a user can block and unblock another user from their profiles', async ({ page, browser }) => {
	const authorContext = await browser.newContext();
	const authorPage = await authorContext.newPage();
	const author = await signIn(authorPage, accounts.author);
	const reader = await signIn(page, accounts.reader);

	await authorPage.goto(`/authors/${reader.id}`);
	const blockResponsePromise = authorPage.waitForResponse(
		(response) =>
			response.request().method() === 'PATCH' &&
			new URL(response.url()).pathname === `/api/v1/friends/block/${reader.id}`,
	);
	await authorPage.getByRole('button', { name: 'Block user' }).click();
	expect((await blockResponsePromise).status()).toBe(200);

	await page.goto(`/authors/${author.id}`);
	await expect(page.getByText('You were blocked by this user.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Send friend request' })).toHaveCount(0);

	await authorPage.goto('/my-profile');
	await expect(authorPage.getByRole('heading', { name: 'Blocked users' })).toBeVisible();
	await expect(
		authorPage.getByRole('link', { name: 'Open profile for @e2e_reader' }),
	).toBeVisible();
	const unblockResponsePromise = authorPage.waitForResponse(
		(response) =>
			response.request().method() === 'PATCH' &&
			new URL(response.url()).pathname === `/api/v1/friends/unblock/${reader.id}`,
	);
	await authorPage.getByRole('button', { name: 'Unblock', exact: true }).click();
	expect((await unblockResponsePromise).status()).toBe(200);
	await expect(authorPage.getByText('You have not blocked anyone.')).toBeVisible();

	await page.reload();
	await expect(page.getByRole('button', { name: 'Send friend request' })).toBeVisible();
	await signOut(page);
	await signOut(authorPage);
	await authorContext.close();
});

test('a reader can send a friend request that the author accepts', async ({ page, browser }) => {
	const authorContext = await browser.newContext();
	const authorPage = await authorContext.newPage();
	const author = await signIn(authorPage, accounts.author);
	const reader = await signIn(page, accounts.reader);
	await page.goto(`/authors/${author.id}`);
	const sendRequestResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === `/api/v1/friends/${author.id}`,
	);
	await page.getByRole('button', { name: 'Send friend request' }).click();
	expect((await sendRequestResponsePromise).status()).toBe(201);
	await signOut(page);

	await signIn(page, accounts.author);
	await page.goto('/my-profile/friend-requests');
	await expect(page.getByText('E2E Reader', { exact: true })).toBeVisible();
	const acceptRequestResponsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'PATCH' &&
			new URL(response.url()).pathname === `/api/v1/friends/accept/${reader.id}`,
	);
	await page.getByRole('button', { name: 'Accept request' }).click();
	expect((await acceptRequestResponsePromise).status()).toBe(200);
	await expect(page.getByText('E2E Reader', { exact: true })).toHaveCount(0);
	await signOut(page);
	await signOut(authorPage);
	await authorContext.close();
});
