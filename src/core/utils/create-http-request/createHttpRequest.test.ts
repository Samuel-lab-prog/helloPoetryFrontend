/* eslint-disable require-await */

import { createHTTPRequest } from './createHttpRequest';

const realFetch = globalThis.fetch;
const realDocument = globalThis.document;
const realBaseUrl = import.meta.env.VITE_API_URL;

type MockJsonResponse = {
	status: number;
	body: unknown;
	contentType?: string;
};

function mockFetchJsonResponse({
	status,
	body,
	contentType = 'application/json',
}: MockJsonResponse) {
	const response = new Response(JSON.stringify(body), {
		status,
		headers: {
			'Content-Type': contentType,
		},
	});

	globalThis.fetch = vi.fn(async () => response) as typeof fetch;
}

function createQueuedFetch(responses: Response[]) {
	return vi.fn(async () => responses.shift()!);
}

describe('UTIL', () => {
	describe('createHTTPRequest', () => {
		beforeEach(() => {
			import.meta.env.VITE_API_URL = realBaseUrl;
		});

		afterEach(() => {
			globalThis.fetch = realFetch;
			globalThis.document = realDocument;
			import.meta.env.VITE_API_URL = realBaseUrl;
			vi.restoreAllMocks();
		});

		it('throws when VITE_API_URL is missing', async () => {
			import.meta.env.VITE_API_URL = '';

			await expect(createHTTPRequest({ path: '/users' })).rejects.toThrow(
				'VITE_API_URL is not defined',
			);
		});

		it('builds url with params and query', async () => {
			const responseBody = { ok: true };
			const baseUrl = import.meta.env.VITE_API_URL;
			mockFetchJsonResponse({ status: 200, body: responseBody });

			await createHTTPRequest({
				path: '/poems',
				params: [1, 'slug'],
				query: { q: 'hello', tags: ['a', 'b'], empty: undefined },
			});

			expect(globalThis.fetch).toHaveBeenCalledWith(
				`${baseUrl}/poems/1/slug?q=hello&tags=a&tags=b`,
				expect.objectContaining({ method: 'GET' }),
			);
		});

		it('adds json headers and csrf token for unsafe methods', async () => {
			const baseUrl = import.meta.env.VITE_API_URL;
			globalThis.document = { cookie: 'csrf_token=abc123' } as Document;
			mockFetchJsonResponse({ status: 200, body: { ok: true } });

			await createHTTPRequest({
				path: '/users',
				method: 'POST',
				body: { name: 'Ana' },
				headers: { 'x-custom': 'yes' },
			});

			expect(globalThis.fetch).toHaveBeenCalledWith(
				`${baseUrl}/users`,
				expect.objectContaining({
					method: 'POST',
					headers: expect.objectContaining({
						'Content-Type': 'application/json',
						'x-csrf-token': 'abc123',
						'x-custom': 'yes',
					}),
					body: JSON.stringify({ name: 'Ana' }),
				}),
			);
		});

		it('uses the bootstrap response token when the API cookie is cross-site', async () => {
			const baseUrl = import.meta.env.VITE_API_URL;
			globalThis.document = { cookie: '' } as Document;
			const responses = [
				new Response(JSON.stringify({ id: 1 }), {
					status: 200,
					headers: { 'Content-Type': 'application/json' },
				}),
				new Response(JSON.stringify({ csrfToken: 'cross-site-token' }), {
					status: 200,
					headers: { 'Content-Type': 'application/json' },
				}),
				new Response(JSON.stringify({ id: 2 }), {
					status: 201,
					headers: { 'Content-Type': 'application/json' },
				}),
			];
			const fetch = createQueuedFetch(responses);
			globalThis.fetch = fetch as typeof globalThis.fetch;

			await createHTTPRequest({ path: '/auth/login', method: 'POST', body: {} });
			await createHTTPRequest({ path: '/auth/csrf' });
			await createHTTPRequest({ path: '/users', method: 'POST', body: {} });

			const createUserRequest = fetch.mock.calls[2];
			expect(createUserRequest?.[0]).toBe(`${baseUrl}/users`);
			expect(createUserRequest?.[1]?.credentials).toBe('include');
			expect(new Headers(createUserRequest?.[1]?.headers).get('x-csrf-token')).toBe(
				'cross-site-token',
			);
			// The bootstrap response is the readable source of the token; the browser
			// does not expose cookies belonging to the API's different domain.
			expect(fetch).toHaveBeenCalledTimes(3);
		});

		it('bootstraps a CSRF token automatically after login when the cookie is unreadable', async () => {
			const baseUrl = import.meta.env.VITE_API_URL;
			globalThis.document = { cookie: '' } as Document;
			const responses = [
				new Response(JSON.stringify({ id: 1 }), {
					status: 200,
					headers: { 'Content-Type': 'application/json' },
				}),
				new Response(JSON.stringify({ csrfToken: 'fresh-token' }), {
					status: 200,
					headers: { 'Content-Type': 'application/json' },
				}),
				new Response(JSON.stringify({ ok: true }), {
					status: 200,
					headers: { 'Content-Type': 'application/json' },
				}),
			];
			const fetch = createQueuedFetch(responses);
			globalThis.fetch = fetch as typeof globalThis.fetch;

			await createHTTPRequest({ path: '/auth/login', method: 'POST', body: {} });
			await createHTTPRequest({ path: '/users/me', method: 'PATCH', body: {} });

			expect(fetch).toHaveBeenNthCalledWith(
				2,
				`${baseUrl}/auth/csrf`,
				expect.objectContaining({ method: 'GET', credentials: 'include' }),
			);
			const updateRequest = fetch.mock.calls[2];
			expect(updateRequest?.[0]).toBe(`${baseUrl}/users/me`);
			expect(new Headers(updateRequest?.[1]?.headers).get('x-csrf-token')).toBe('fresh-token');
		});

		it('throws AppErrorType on non-2xx responses', async () => {
			mockFetchJsonResponse({
				status: 404,
				body: { message: 'Not found', code: 'NOT_FOUND' },
			});

			await expect(createHTTPRequest({ path: '/missing' })).rejects.toMatchObject({
				statusCode: 404,
				message: 'Not found',
				code: 'NOT_FOUND',
			});
		});
	});
});
