// @vitest-environment happy-dom
import {
	createQueryClientWrapper,
	createTestQueryClient,
} from '@root/core/testing/renderHookWithQueryClient';
import * as friendsApi from '@root/features/friends/public/friendRequests';
import { getUserProfileQueryKey } from '@root/features/users/public/userQueries';
import { clearTestAuthClient, setTestAuthClient } from '@root/test-support/authClientStore';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useUserBlocking } from '../useUserBlocking';

afterEach(() => {
	vi.restoreAllMocks();
	clearTestAuthClient();
});

describe('FEATURE HOOK - Friends - useUserBlocking', () => {
	it('blocks and unblocks a user and refreshes both profiles', async () => {
		setTestAuthClient();
		const block = vi.spyOn(friendsApi, 'blockUser').mockResolvedValue(undefined);
		const unblock = vi.spyOn(friendsApi, 'unblockUser').mockResolvedValue(undefined);
		const client = createTestQueryClient();
		const invalidate = vi.spyOn(client, 'invalidateQueries');
		const { result } = renderHook(() => useUserBlocking(), {
			wrapper: createQueryClientWrapper(client),
		});

		act(() => result.current.blockUser(42));
		await waitFor(() => expect(block).toHaveBeenCalledWith(42));
		await waitFor(() =>
			expect(invalidate).toHaveBeenCalledWith({
				queryKey: getUserProfileQueryKey(42),
			}),
		);
		expect(invalidate).toHaveBeenCalledWith({
			queryKey: getUserProfileQueryKey(123),
		});
		await waitFor(() => expect(result.current.isBlockingUser(42)).toBe(false));
		act(() => result.current.unblockUser(42));
		await waitFor(() => expect(unblock).toHaveBeenCalledWith(42));
	});

	it('exposes an error when blocking fails', async () => {
		vi.spyOn(friendsApi, 'blockUser').mockRejectedValue(new Error('failed'));
		const { result } = renderHook(() => useUserBlocking(), {
			wrapper: createQueryClientWrapper(createTestQueryClient()),
		});
		act(() => result.current.blockUser(42));
		await waitFor(() => expect(result.current.errorMessage).toContain('Could not update'));
	});
});
