import { auth } from '@Api/auth/endpoints';
import { eventBus } from '@root/core/events/eventBus';
import { useAuthClientStore } from '@root/core/stores/useAuthClientStore';

import { createHTTPRequest } from './createHttpRequest';

const realFetch = globalThis.fetch;
const realDocument = globalThis.document;
const originalLocksDescriptor = Object.getOwnPropertyDescriptor(navigator, 'locks');

function jsonResponse(status: number, body: unknown) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json' },
	});
}

describe('createHTTPRequest session integration', () => {
	let clearAuthClient: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		import.meta.env.VITE_API_URL = 'https://api.test';
		globalThis.document = { cookie: 'csrf_token=session-csrf' } as Document;
		useAuthClientStore.setState({
			authClient: { id: 987, role: 'author', status: 'active' },
			unreadNotificationsCount: 0,
		});
		clearAuthClient = vi.spyOn(useAuthClientStore.getState(), 'clearAuthClient');
		vi.clearAllMocks();
	});

	afterEach(() => {
		globalThis.fetch = realFetch;
		globalThis.document = realDocument;
		if (originalLocksDescriptor) {
			Object.defineProperty(navigator, 'locks', originalLocksDescriptor);
		} else {
			Reflect.deleteProperty(navigator, 'locks');
		}
		vi.restoreAllMocks();
		useAuthClientStore.getState().clearAuthClient();
	});

	it('clears an active session and publishes logout after refresh fails for an expired 401', async () => {
		const fetch = vi
			.fn()
			.mockResolvedValueOnce(jsonResponse(401, { code: 'UNAUTHORIZED', message: 'expired' }))
			.mockResolvedValueOnce(new Response(null, { status: 503 }));
		globalThis.fetch = fetch as typeof globalThis.fetch;
		const publish = vi.spyOn(eventBus, 'publish').mockResolvedValue(undefined);

		await expect(createHTTPRequest({ path: '/users/me' })).rejects.toMatchObject({
			statusCode: 401,
			code: 'UNAUTHORIZED',
		});

		expect(clearAuthClient).toHaveBeenCalledOnce();
		expect(publish).toHaveBeenCalledWith(
			'userLoggedOut',
			expect.objectContaining({ userId: 987, reason: 'sessionExpired' }),
		);
	});

	it('does not clear a banned session when its 401 response explicitly identifies a ban', async () => {
		globalThis.fetch = vi
			.fn()
			.mockResolvedValueOnce(jsonResponse(401, { code: 'BANNED', message: 'account banned' }))
			.mockResolvedValueOnce(new Response(null, { status: 503 })) as typeof globalThis.fetch;
		const publish = vi.spyOn(eventBus, 'publish').mockResolvedValue(undefined);

		await expect(createHTTPRequest({ path: '/users/me' })).rejects.toMatchObject({
			statusCode: 401,
			code: 'BANNED',
		});

		expect(clearAuthClient).not.toHaveBeenCalled();
		expect(publish).not.toHaveBeenCalled();
	});

	it('retries the original request after refresh succeeds without clearing the session', async () => {
		globalThis.fetch = vi
			.fn()
			.mockResolvedValueOnce(jsonResponse(401, { code: 'UNAUTHORIZED', message: 'expired' }))
			.mockResolvedValueOnce(new Response(null, { status: 200 }))
			.mockResolvedValueOnce(jsonResponse(200, { ok: true })) as typeof globalThis.fetch;

		await expect(createHTTPRequest({ path: '/users/me' })).resolves.toEqual({ ok: true });
		expect(globalThis.fetch).toHaveBeenCalledTimes(3);
		expect(globalThis.fetch).toHaveBeenNthCalledWith(
			2,
			'https://api.test/auth/refresh',
			expect.objectContaining({
				method: 'POST',
				credentials: 'include',
				headers: { 'x-csrf-token': 'session-csrf' },
			}),
		);
		expect(clearAuthClient).not.toHaveBeenCalled();
	});

	it('coordinates refresh through the browser lock shared by tabs', async () => {
		const request = vi.fn((_name: string, callback: () => Promise<boolean>) => callback());
		Object.defineProperty(navigator, 'locks', {
			configurable: true,
			value: { request },
		});
		globalThis.fetch = vi
			.fn()
			.mockResolvedValueOnce(jsonResponse(401, { code: 'UNAUTHORIZED', message: 'expired' }))
			.mockResolvedValueOnce(new Response(null, { status: 200 }))
			.mockResolvedValueOnce(jsonResponse(200, { ok: true })) as typeof globalThis.fetch;

		await expect(createHTTPRequest({ path: '/users/me' })).resolves.toEqual({ ok: true });
		expect(request).toHaveBeenCalledWith('hello-poetry-auth-refresh', expect.any(Function));
	});

	it('sends logout with CSRF and credentials without attempting automatic refresh', async () => {
		const fetch = vi.fn().mockResolvedValueOnce(jsonResponse(200, { success: true }));
		globalThis.fetch = fetch as typeof globalThis.fetch;

		await expect(auth.logout.mutate(undefined)).resolves.toEqual({ success: true });

		expect(fetch).toHaveBeenCalledOnce();
		expect(fetch).toHaveBeenCalledWith(
			'https://api.test/auth/logout',
			expect.objectContaining({
				method: 'POST',
				credentials: 'include',
				headers: { 'x-csrf-token': 'session-csrf' },
			}),
		);
	});

	it('does not attempt refresh when the logout request fails', async () => {
		const fetch = vi
			.fn()
			.mockResolvedValueOnce(
				jsonResponse(401, { code: 'UNAUTHORIZED', message: 'not authenticated' }),
			);
		globalThis.fetch = fetch as typeof globalThis.fetch;

		await expect(auth.logout.mutate(undefined)).rejects.toMatchObject({
			statusCode: 401,
		});
		expect(fetch).toHaveBeenCalledOnce();
	});
});
