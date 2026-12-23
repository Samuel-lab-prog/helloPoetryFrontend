import {
	createQueryClientWrapper,
	createTestQueryClient,
} from '@root/core/testing/renderHookWithQueryClient';
import * as friendsApi from '@root/features/friends/public/friendRequests';
import type { AuthorProfileType } from '@root/features/poems/public/types';
import * as usersApi from '@root/features/users/public/userQueries';
import {
	clearTestAuthClient,
	setTestAuthClient,
	setTestAuthStatus,
} from '@root/test-support/authClientStore';
import { renderHook } from '@testing-library/react';
import { vi } from 'vitest';

import { useCancelFriendRequest } from '../useCancelFriendRequest';
import { useFriendRequestActions } from '../useFriendRequestActions';
import { useSendFriendRequest } from '../useSendFriendRequest';
import {
	authorId,
	authorProfile,
	getProfileKey,
	getRequestsKey,
	requesterId,
	seedAuthorProfile,
} from './fixtures';

function createFriendsActionsPort() {
	const friendsActionsPort = {
		sendFriendRequest: vi.spyOn(friendsApi, 'sendFriendRequest').mockResolvedValue({
			id: 1,
			requesterId: 123,
			addresseeId: authorId,
			createdAt: '2026-06-20T12:00:00.000Z',
		}),
		blockUser: vi.spyOn(friendsApi, 'blockUser').mockResolvedValue(undefined),
		unblockUser: vi.spyOn(friendsApi, 'unblockUser').mockResolvedValue(undefined),
		cancelFriendRequest: vi.spyOn(friendsApi, 'cancelFriendRequest').mockResolvedValue(undefined),
		acceptFriendRequest: vi.spyOn(friendsApi, 'acceptFriendRequest').mockResolvedValue(undefined),
		rejectFriendRequest: vi.spyOn(friendsApi, 'rejectFriendRequest').mockResolvedValue(undefined),
		getRequestsKey: vi
			.spyOn(friendsApi, 'getFriendRequestsQueryKey')
			.mockReturnValue(getRequestsKey()),
	};
	vi.spyOn(usersApi, 'getUserProfileQueryKey').mockImplementation(getProfileKey);
	return friendsActionsPort;
}

function createBaseFriendScenario() {
	setTestAuthClient();
	const queryClient = createTestQueryClient();
	const friendsActionsPort = createFriendsActionsPort();
	const scenario = {
		queryClient,
		friendsActionsPort,
		mocks: {
			friendsActionsPort,
		} as Record<string, unknown>,
		asLoggedOutVisitor() {
			clearTestAuthClient();
			return this;
		},
		asAuthenticatedUser() {
			setTestAuthClient();
			return this;
		},
		asBannedUser() {
			setTestAuthStatus('banned');
			return this;
		},
		withAuthorProfile(profile: AuthorProfileType = authorProfile) {
			seedAuthorProfile(queryClient, profile);
			return this;
		},
		withSendFailure(error: unknown = new Error('send failed')) {
			friendsActionsPort.sendFriendRequest.mockRejectedValue(error);
			return this;
		},
		withCancelFailure(error: unknown = new Error('cancel failed')) {
			friendsActionsPort.cancelFriendRequest.mockRejectedValue(error);
			return this;
		},
		withAcceptFailure(error: unknown = new Error('accept failed')) {
			friendsActionsPort.acceptFriendRequest.mockRejectedValue(error);
			return this;
		},
		withRejectFailure(error: unknown = new Error('reject failed')) {
			friendsActionsPort.rejectFriendRequest.mockRejectedValue(error);
			return this;
		},
		getCachedProfile(id = authorId) {
			return queryClient.getQueryData<AuthorProfileType>(getProfileKey(id));
		},
	};

	return scenario;
}

export function makeSendFriendRequestScenario() {
	const scenario = createBaseFriendScenario();
	return Object.assign(scenario, {
		render() {
			return renderHook(() => useSendFriendRequest(), {
				wrapper: createQueryClientWrapper(scenario.queryClient),
			});
		},
	});
}

export function makeCancelFriendRequestScenario() {
	const scenario = createBaseFriendScenario();
	return Object.assign(scenario, {
		render() {
			return renderHook(() => useCancelFriendRequest(), {
				wrapper: createQueryClientWrapper(scenario.queryClient),
			});
		},
	});
}

export function makeFriendRequestActionsScenario() {
	const incomingProfile: AuthorProfileType = {
		...authorProfile,
		id: requesterId,
		isFriend: false,
		isFriendRequester: false,
		hasIncomingFriendRequest: true,
	};
	const scenario = createBaseFriendScenario();
	return Object.assign(scenario, {
		withRequesterProfile(profile: AuthorProfileType = incomingProfile) {
			seedAuthorProfile(scenario.queryClient, profile);
			return this;
		},
		getCachedRequesterProfile(id = requesterId) {
			return scenario.queryClient.getQueryData<AuthorProfileType>(getProfileKey(id));
		},
		render() {
			return renderHook(() => useFriendRequestActions(), {
				wrapper: createQueryClientWrapper(scenario.queryClient),
			});
		},
	});
}
