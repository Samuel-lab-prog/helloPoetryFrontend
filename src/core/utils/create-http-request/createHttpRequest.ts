import { eventBus } from '@root/core/events/eventBus';
import { useAuthClientStore } from '@root/core/stores/useAuthClientStore';

import type { AppErrorType } from '../appError';

type QueryPrimitive = string | number | boolean;
type QueryValue = QueryPrimitive | QueryPrimitive[] | undefined;
type QueryParams = Record<string, QueryValue>;

let refreshSessionInFlight: Promise<boolean> | null = null;
let csrfTokenCache: string | null = null;

export type HttpRequestOptions<TBody> = {
	path: string;
	method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
	query?: QueryParams;
	params?: (string | number)[];
	body?: TBody;
	credentials?: RequestCredentials;
	signal?: AbortSignal;
	headers?: HeadersInit;
};

/**
 * Creates and sends an HTTP request to the API and returns the parsed JSON payload.
 *
 * This helper:
 * - Prefixes `path` with `import.meta.env.VITE_API_URL`.
 * - Appends `params` as additional path segments.
 * - Serializes `query` into the URL, skipping `undefined` values.
 * - Sends JSON when `body` is provided and sets `Content-Type: application/json`.
 * - Parses JSON responses and throws a typed `AppErrorType` for non-2xx statuses.
 *
 * @example
 * const profile = await createHTTPRequest<User>({
 *   path: '/users',
 *   params: [userId],
 *   query: { include: 'settings', tags: ['a', 'b'] },
 * });
 *
 * @example
 * await createHTTPRequest<void, UpdatePayload>({
 *   path: '/users',
 *   params: [userId],
 *   method: 'PATCH',
 *   body: { name: 'Ana' },
 *   signal: abortController.signal,
 * });
 *
 * @throws AppErrorType When the response status is not successful.
 *
 * Note: The request options allow a body for any HTTP method. Callers must ensure
 * compatibility with the target server when sending a body with GET requests.
 */
export async function createHTTPRequest<TResponse, TBody = undefined>({
	path,
	method = 'GET',
	query,
	params,
	body,
	credentials = 'include',
	signal,
	headers,
}: HttpRequestOptions<TBody>): Promise<TResponse> {
	const baseUrl = import.meta.env.VITE_API_URL;
	if (!baseUrl) throw new Error('VITE_API_URL is not defined');

	const url = buildUrl(baseUrl, path, params, query);
	const isUnsafeMethod = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
	const csrfToken = isUnsafeMethod && path !== '/auth/login' ? await getCsrfToken(baseUrl) : null;

	async function requestOnce(): Promise<TResponse> {
		const response = await fetch(url, {
			method,
			credentials,
			signal,
			headers: {
				...(body ? { 'Content-Type': 'application/json' } : {}),
				...(isUnsafeMethod && csrfToken ? { 'x-csrf-token': csrfToken } : {}),
				...headers,
			},
			body: body ? JSON.stringify(body) : undefined,
		});

		const contentType = response.headers.get('content-type');
		const hasJson = contentType?.includes('application/json');
		const parsedBody = hasJson ? await response.json() : null;

		if (!response.ok) {
			const error: AppErrorType = {
				statusCode: response.status,
				message: parsedBody?.message ?? `HTTP error ${response.status}`,
				code: parsedBody?.code ?? 'INTERNAL_SERVER_ERROR',
			};
			throw error;
		}

		if (path === '/auth/csrf' && typeof parsedBody?.csrfToken === 'string') {
			csrfTokenCache = parsedBody.csrfToken;
		}
		if (path === '/auth/login' || path === '/auth/logout') {
			// Login issues a new CSRF cookie and logout expires it. A later unsafe
			// request will bootstrap a fresh token when the cookie is cross-site.
			csrfTokenCache = null;
		}
		return parsedBody;
	}

	try {
		return await requestOnce();
	} catch (error) {
		const appError = error as AppErrorType;
		const canTryRefresh =
			path !== '/auth/login' &&
			path !== '/auth/refresh' &&
			path !== '/auth/logout' &&
			(appError.statusCode === 401 ||
				(appError.statusCode === 422 &&
					appError.code === 'VALIDATION' &&
					appError.message.toLowerCase().includes('validation failed')));

		if (!canTryRefresh) throw error;

		const refreshed = await refreshSession(baseUrl);
		if (!refreshed) {
			clearExpiredSession(appError);
			throw error;
		}

		return requestOnce();
	}
}

function isBannedSessionError(error: AppErrorType): boolean {
	return error.message.toLowerCase().includes('banned');
}

function clearExpiredSession(error: AppErrorType): void {
	if (isBannedSessionError(error)) return;

	const userId = useAuthClientStore.getState().authClient?.id ?? null;
	if (!userId) return;
	useAuthClientStore.getState().clearAuthClient();
	void eventBus.publish('userLoggedOut', {
		userId,
		reason: 'sessionExpired',
		loggedOutAt: new Date().toISOString(),
	});
}

function refreshSession(baseUrl: string): Promise<boolean> {
	if (refreshSessionInFlight) return refreshSessionInFlight;

	const refresh = async () => {
		try {
			const csrfToken = await getCsrfToken(baseUrl);
			const response = await fetch(`${baseUrl}/auth/refresh`, {
				method: 'POST',
				credentials: 'include',
				headers: csrfToken ? { 'x-csrf-token': csrfToken } : undefined,
			});
			return response.ok;
		} catch {
			return false;
		}
	};
	const lockManager = typeof navigator === 'undefined' ? undefined : navigator.locks;
	refreshSessionInFlight = (
		lockManager ? lockManager.request('hello-poetry-auth-refresh', refresh) : refresh()
	).finally(() => {
		refreshSessionInFlight = null;
	});

	return refreshSessionInFlight;
}

async function getCsrfToken(baseUrl: string): Promise<string> {
	const cookieToken = getCookieValue('csrf_token');
	if (cookieToken) return cookieToken;
	if (csrfTokenCache) return csrfTokenCache;

	const response = await fetch(`${baseUrl}/auth/csrf`, {
		method: 'GET',
		credentials: 'include',
	});
	const body = (await response.json().catch(() => null)) as { csrfToken?: unknown } | null;
	if (!response.ok || typeof body?.csrfToken !== 'string') {
		throw new Error('Unable to obtain a CSRF token');
	}

	csrfTokenCache = body.csrfToken;
	return csrfTokenCache;
}

/**
 * Reads a cookie value by name from `document.cookie`.
 */
function getCookieValue(name: string): string | null {
	if (typeof document === 'undefined') return null;
	const cookies = document.cookie.split(';').map((cookie) => cookie.trim());
	const target = cookies.find((cookie) => cookie.startsWith(`${name}=`));
	if (!target) return null;
	return decodeURIComponent(target.split('=').slice(1).join('='));
}

/**
 * Builds a URL with optional path params and query string.
 */
function buildUrl(
	baseUrl: string,
	path: string,
	params?: (string | number)[],
	query?: QueryParams,
): string {
	let url = `${baseUrl}${path}`;

	if (params && params.length > 0) url += `/${params.join('/')}`;

	if (query) {
		const filteredEntries = Object.entries(query).flatMap(([key, value]) => {
			if (value === undefined) return [];
			if (Array.isArray(value)) {
				return value
					.filter((item) => item !== undefined)
					.map((item) => [key, String(item)] as [string, string]);
			}
			return [[key, String(value)] as [string, string]];
		});

		if (filteredEntries.length > 0) {
			const searchParams = new URLSearchParams(filteredEntries).toString();
			url += `?${searchParams}`;
		}
	}

	return url;
}
