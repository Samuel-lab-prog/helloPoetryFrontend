import { expect, type Page, test } from '@playwright/test';

const author = { email: 'e2e-author@hello-poetry.test', password: 'HelloPoetry-E2E-Only-2026' };

async function signIn(page: Page) {
	await page.goto('/login');
	await page.getByLabel('Email').fill(author.email);
	await page.getByLabel('Password').fill(author.password);
	const responsePromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === '/api/v1/auth/login',
	);
	await page.getByRole('button', { name: 'Sign in' }).click();
	expect((await responsePromise).status()).toBe(200);
}

test('two browser tabs renew an expired session without losing either request', async ({
	page,
	context,
}) => {
	await signIn(page);
	const secondTab = await context.newPage();
	let rejectedProfileRequests = 0;
	let releaseRejectedRequests: () => void = () => {};
	const bothRequestsReady = new Promise<void>((resolve) => {
		releaseRejectedRequests = resolve;
	});
	await context.route('**/api/v1/users/*/profile', async (route) => {
		if (rejectedProfileRequests >= 2) {
			await route.continue();
			return;
		}
		rejectedProfileRequests += 1;
		if (rejectedProfileRequests === 2) releaseRejectedRequests();
		await bothRequestsReady;
		await route.fulfill({
			status: 401,
			contentType: 'application/json',
			body: JSON.stringify({
				statusCode: 401,
				code: 'UNAUTHORIZED',
				message: 'expired access token',
			}),
		});
	});

	await Promise.all([page.goto('/my-profile'), secondTab.goto('/my-profile')]);
	await expect(page.getByRole('heading', { name: 'My Profile' })).toBeVisible();
	await expect(secondTab.getByRole('heading', { name: 'My Profile' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
	await expect(secondTab.getByRole('button', { name: 'Sign out' })).toBeVisible();
	await context.unrouteAll();
});
