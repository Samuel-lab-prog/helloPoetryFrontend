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

async function postApiJson(page: Page, path: string, body: unknown) {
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

function makePngFixture() {
	return {
		name: 'avatar.png',
		mimeType: 'image/png',
		buffer: Buffer.from(
			'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pWQAAAAASUVORK5CYII=',
			'base64',
		),
	};
}

test('avatar uploads enforce client and server constraints, retry, and persist the returned URL', async ({
	page,
}) => {
	await signIn(page);
	await page.goto('/my-profile');
	const fileInput = page.locator('input[type="file"]');
	await page.getByRole('button', { name: 'Edit profile' }).click();

	await fileInput.setInputFiles({
		name: 'avatar.txt',
		mimeType: 'text/plain',
		buffer: Buffer.from('no'),
	});
	await expect(
		page.getByText('Unsupported image format. Use JPG, PNG, WEBP, or GIF.'),
	).toBeVisible();
	await fileInput.setInputFiles({
		name: 'large.png',
		mimeType: 'image/png',
		buffer: Buffer.alloc(5_000_001),
	});
	await expect(page.getByText('Choose an image up to 5MB.')).toBeVisible();
	expect(
		await postApiJson(page, '/users/avatar/upload-url', {
			contentType: 'image/png',
			contentLength: 5_000_001,
		}),
	).toBe(422);
	expect(
		await postApiJson(page, '/users/avatar/upload-url', {
			contentType: 'text/plain',
			contentLength: 2,
		}),
	).toBe(422);

	let failFirstUpload = true;
	await page.route('http://127.0.0.1:9090/**', async (route) => {
		if (failFirstUpload && route.request().method() === 'POST') {
			failFirstUpload = false;
			await route.fulfill({ status: 503, body: 'disposable upload failure' });
			return;
		}
		await route.continue();
	});
	await fileInput.setInputFiles(makePngFixture());
	const failedUploadPromise = page.waitForResponse(
		(response) => response.request().method() === 'POST' && new URL(response.url()).port === '9090',
	);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	expect((await failedUploadPromise).status()).toBe(503);
	await expect(
		page.getByText("We couldn't upload your avatar. Check your connection and try again."),
	).toBeVisible();

	const avatarRequestPromise = page.waitForResponse(
		(response) =>
			response.request().method() === 'POST' &&
			new URL(response.url()).pathname === '/api/v1/users/avatar/upload-url',
	);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	expect((await avatarRequestPromise).status()).toBe(200);
	const avatarImage = page.getByRole('main').locator('img[src*="/avatars/"]');
	await expect(avatarImage).toHaveAttribute('src', /\/avatars\/.+\.png$/);
	await expect
		.poll(() => avatarImage.evaluate((image) => (image as HTMLImageElement).naturalWidth))
		.toBeGreaterThan(0);
	await page.unrouteAll();
});
