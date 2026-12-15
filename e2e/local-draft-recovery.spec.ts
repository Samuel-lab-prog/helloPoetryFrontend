import { expect, type Page, test, type TestInfo } from '@playwright/test';

const apiBase = 'http://127.0.0.1:5199/api/v1';
const recoveryPrefix = 'hello-poetry:poem-draft-recovery:v1:';

async function waitForLocalCopy(page: Page) {
	await expect
		.poll(() =>
			page.evaluate(
				(prefix) => Object.keys(localStorage).some((key) => key.startsWith(prefix)),
				recoveryPrefix,
			),
		)
		.toBe(true);
}
const poemId = 742;
let serverUpdatedAt = '2026-10-20T12:00:00.000Z';

function mockPoem(updatedAt = serverUpdatedAt) {
	return {
		id: poemId,
		title: 'Server poem title',
		slug: 'server-poem-title',
		excerpt: 'Server summary with enough words to satisfy the editor.',
		content: 'Server poem content with enough words to satisfy validation.',
		audioUrl: null,
		status: 'draft',
		visibility: 'private',
		moderationStatus: 'approved',
		rejectionReason: null,
		isCommentable: true,
		createdAt: '2026-10-19T12:00:00.000Z',
		updatedAt: updatedAt,
		tags: [{ id: 1, name: 'server-tag' }],
		author: {
			id: 371,
			name: 'Local E2E Author',
			nickname: 'local-e2e-author',
			avatarUrl: null,
			status: 'active',
		},
		stats: { likesCount: 0, commentsCount: 0, likedByCurrentUser: false },
	};
}

async function useIsolatedMockApi(page: Page, userId = 371) {
	await page.addInitScript(
		({ id }) => {
			if (!window.localStorage.getItem('auth-client')) {
				window.localStorage.setItem(
					'auth-client',
					JSON.stringify({ authClient: { id, role: 'author', status: 'active' } }),
				);
			}
		},
		{ id: userId },
	);

	await page.route('**/*', async (route) => {
		const request = route.request();
		const url = new URL(request.url());
		if (!url.href.startsWith(`${apiBase}/`)) {
			if (url.origin === 'http://127.0.0.1:4173' || url.origin === 'http://127.0.0.1:4176')
				return route.continue();
			return route.abort();
		}
		let body: unknown = {};
		let status = 200;
		if (request.method() === 'GET' && url.pathname.endsWith('/auth/csrf')) {
			await route.fulfill({
				status: 200,
				headers: { 'set-cookie': 'csrf_token=e2e-csrf-token; Path=/; SameSite=Lax' },
				json: { csrfToken: 'e2e-csrf-token' },
			});
			return;
		}

		if (request.method() === 'GET' && url.pathname.endsWith('/profile')) {
			const id = Number(url.pathname.split('/').at(-2));
			body = {
				id,
				name: 'Local E2E Author',
				nickname: `local-e2e-${id}`,
				bio: '',
				avatarUrl: null,
				role: 'author',
				status: 'active',
				email: `local-${id}@hello-poetry.test`,
				emailVerifiedAt: null,
				unreadNotificationsCount: 0,
				poems: [],
				stats: { poems: [], commentsIds: [], friends: [] },
				blockedUsersIds: [],
			};
		} else if (request.method() === 'GET' && url.pathname.endsWith('/poems/me')) {
			body = [mockPoem()];
		} else if (request.method() === 'GET' && url.pathname.endsWith(`/poems/${poemId}`)) {
			body = mockPoem();
		} else if (request.method() === 'POST' && url.pathname.endsWith('/poems')) {
			const submitted = request.postDataJSON() as Record<string, unknown>;
			body = {
				...mockPoem(),
				id: 901,
				title: submitted.title,
				excerpt: submitted.excerpt,
				content: submitted.content,
				status: submitted.status,
				visibility: submitted.visibility,
				updatedAt: new Date().toISOString(),
			};
			status = 201;
		} else if (request.method() === 'PUT' && url.pathname.endsWith(`/poems/${poemId}`)) {
			body = { ...mockPoem(new Date().toISOString()), ...request.postDataJSON() };
		} else if (url.pathname.endsWith('/notifications')) {
			body = { notifications: [], hasMore: false };
		} else if (url.pathname.endsWith('/moderation/pending')) {
			body = [];
		} else if (url.pathname.endsWith('/poems')) {
			body = { poems: [], hasMore: false, nextCursor: null };
		}

		await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
	});
}

async function fillNewPoem(page: Page, suffix = 'recovery') {
	await page.getByLabel('Title').fill(`Local ${suffix} poem`);
	await page
		.getByLabel('Summary')
		.fill(`A local ${suffix} summary with enough words for validation.`);
	await page
		.getByLabel('Content (Markdown)')
		.fill(`These are the lines of a local ${suffix} poem with enough words for validation.`);
	const tagInput = page.getByPlaceholder('Add your tags');
	await tagInput.fill('recovery');
	await tagInput.press('Enter');
}

async function acceptUnloadPrompt(page: Page) {
	page.once('dialog', async (dialog) => {
		expect(dialog.type()).toBe('beforeunload');
		await dialog.accept();
	});
}

async function captureFormAtWidth(
	page: Page,
	testInfo: TestInfo,
	path: string,
	prefix: string,
	width: number,
) {
	const capturePage = await page.context().newPage();
	try {
		await useIsolatedMockApi(capturePage);
		await capturePage.setViewportSize({ width, height: 900 });
		await capturePage.goto(path);
		await expect(capturePage.getByLabel('Title')).toBeVisible();
		await expect(capturePage.getByLabel('Content (Markdown)')).toBeVisible();
		if (path.startsWith('/admin')) {
			await expect(capturePage.getByLabel('Title')).toHaveValue('Server poem title');
		}
		expect(
			await capturePage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
			`expected no horizontal overflow at ${width}px`,
		).toBe(true);
		await capturePage.screenshot({
			path: testInfo.outputPath(`${prefix}-${width}.png`),
			fullPage: true,
		});
	} finally {
		await capturePage.close();
	}
}

test.beforeEach(async ({ page }) => {
	serverUpdatedAt = '2026-10-20T12:00:00.000Z';
	await useIsolatedMockApi(page);
});

test('keeps recovery details optional, keyboard accessible, and compact on small screens', async ({
	page,
}, testInfo) => {
	await page.goto('/poems/new');
	await expect(page.getByRole('button', { name: 'Learn more' })).toHaveCount(0);
	await page.goto(`/admin?mode=update&poemId=${poemId}`);
	await expect(page.getByLabel('Title')).toHaveValue('Server poem title');
	const disclosure = page.getByRole('button', { name: /Learn more|Show less/ });
	await expect(disclosure).toBeVisible();
	await expect(page.getByRole('note')).toHaveCount(0);

	await Promise.all(
		[320, 375, 1440].map((width) =>
			captureFormAtWidth(page, testInfo, '/poems/new', 'draft-recovery', width),
		),
	);

	await disclosure.focus();
	await page.keyboard.press('Tab');
	await page.keyboard.press('Shift+Tab');
	expect(await disclosure.evaluate((button) => button.matches(':focus-visible'))).toBe(true);
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'Show less' })).toHaveAttribute(
		'aria-expanded',
		'true',
	);
	await expect(page.getByRole('note')).toContainText('not encrypted');
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'Learn more' })).toHaveAttribute(
		'aria-expanded',
		'false',
	);
	await expect(page.getByRole('note')).toHaveCount(0);

	await expect(page.getByLabel('Title')).toHaveValue('Server poem title');
	await Promise.all(
		[320, 375, 1440].map((width) =>
			captureFormAtWidth(
				page,
				testInfo,
				`/admin?mode=update&poemId=${poemId}`,
				'draft-edit',
				width,
			),
		),
	);
});

test('recovers a new poem explicitly after reload and keeps its copy when leaving', async ({
	page,
}) => {
	await page.goto('/poems/new');
	await fillNewPoem(page);
	await waitForLocalCopy(page);

	await acceptUnloadPrompt(page);
	await page.reload();
	await expect(page.getByRole('region', { name: 'Local draft recovery options' })).toBeVisible();
	await expect(page.getByText(/Local copy available/)).toBeVisible();
	await expect(page.getByLabel('Title')).toHaveValue('');

	await page.getByRole('button', { name: 'Recover copy' }).click();
	await expect(page.getByLabel('Title')).toHaveValue('Local recovery poem');
	await expect(page.getByLabel('Summary')).toHaveValue(
		'A local recovery summary with enough words for validation.',
	);
	await expect(page.getByLabel('Content (Markdown)')).toHaveValue(
		'These are the lines of a local recovery poem with enough words for validation.',
	);
	await expect(
		page.getByLabel('Poem preview').getByText('recovery', { exact: true }),
	).toBeVisible();

	let warnedBeforeLeaving = false;
	page.once('dialog', (dialog) => {
		warnedBeforeLeaving = true;
		void dialog.dismiss();
	});
	await page.getByRole('link', { name: 'Home' }).first().click();
	await expect(page).toHaveURL('/');
	expect(warnedBeforeLeaving).toBe(false);
	expect(
		await page.evaluate(
			(prefix) => Object.keys(localStorage).some((key) => key.startsWith(prefix)),
			recoveryPrefix,
		),
	).toBe(true);

	await page.goto('/poems/new');
	await expect(page.getByRole('region', { name: 'Local draft recovery options' })).toBeVisible();
	await page.getByRole('button', { name: 'Recover copy' }).first().click();
	await expect(page.getByLabel('Title')).toHaveValue('Local recovery poem');
});

test('discards a recovery copy only through its explicit discard action', async ({ page }) => {
	await page.goto('/poems/new');
	await fillNewPoem(page, 'discard');
	await waitForLocalCopy(page);
	await acceptUnloadPrompt(page);
	await page.reload();
	await page.getByRole('button', { name: 'Discard copy' }).click();
	await expect(page.getByRole('region', { name: 'Local draft recovery options' })).toHaveCount(0);
	expect(
		await page.evaluate(
			(prefix) => Object.keys(localStorage).some((key) => key.startsWith(prefix)),
			recoveryPrefix,
		),
	).toBe(false);
});

test('flushes rapid edits on reload before the debounce and does not offer them to another account', async ({
	page,
}) => {
	await page.goto('/poems/new');
	await page.getByLabel('Title').fill('Rapid local poem');
	await page.getByLabel('Summary').fill('A rapid local summary with enough words for validation.');
	await page
		.getByLabel('Content (Markdown)')
		.fill('Rapid typing with enough words for poem validation.');
	await acceptUnloadPrompt(page);
	await page.reload();
	await expect(page.getByRole('region', { name: 'Local draft recovery options' })).toBeVisible();

	await page.evaluate(() => {
		localStorage.setItem(
			'auth-client',
			JSON.stringify({ authClient: { id: 999, role: 'author', status: 'active' } }),
		);
	});
	await page.reload();
	await expect(page.getByRole('region', { name: 'Local draft recovery options' })).toHaveCount(0);
	expect(
		await page.evaluate(
			(prefix) => Object.keys(localStorage).some((key) => key.startsWith(prefix)),
			`${recoveryPrefix}371:`,
		),
	).toBe(true);
});

test('flags an edit snapshot when the server version changed and restores only after a choice', async ({
	page,
}) => {
	await page.goto(`/admin?mode=update&poemId=${poemId}`);
	await expect(page.getByLabel('Title')).toHaveValue('Server poem title');
	await page.getByLabel('Summary').fill('Local summary changed with enough words for recovery.');
	await waitForLocalCopy(page);

	serverUpdatedAt = '2026-10-20T12:05:00.000Z';
	await acceptUnloadPrompt(page);
	await page.reload();
	await expect(page.getByText(/The server version changed/i)).toBeVisible();
	await expect(page.getByLabel('Summary')).toHaveValue(
		'Server summary with enough words to satisfy the editor.',
	);
	await page.getByRole('button', { name: 'Recover copy' }).click();
	await expect(page.getByLabel('Summary')).toHaveValue(
		'Local summary changed with enough words for recovery.',
	);
});

test('removes the matching snapshot after a successful server save', async ({ page }) => {
	await page.goto('/poems/new');
	await fillNewPoem(page, 'saved');
	await waitForLocalCopy(page);
	await page.getByRole('button', { name: 'Create Poem' }).click();
	await expect(page.getByText('Your poem has been saved as a draft.')).toBeVisible();
	expect(
		await page.evaluate(
			(prefix) => Object.keys(localStorage).some((key) => key.startsWith(prefix)),
			recoveryPrefix,
		),
	).toBe(false);
});

test('reports local storage failure without interrupting the form', async ({ page }) => {
	await page.addInitScript((prefix) => {
		const originalSetItem = Storage.prototype.setItem;
		Storage.prototype.setItem = function setItem(key: string, value: string) {
			if (key.startsWith(prefix)) throw new DOMException('Storage disabled', 'QuotaExceededError');
			return originalSetItem.call(this, key, value);
		};
	}, recoveryPrefix);
	await page.goto('/poems/new');
	await fillNewPoem(page, 'storage error');
	await expect(page.getByText(/Could not keep a local copy/i)).toBeVisible();
	await expect(page.getByLabel('Content (Markdown)')).toHaveValue(
		'These are the lines of a local storage error poem with enough words for validation.',
	);
});
