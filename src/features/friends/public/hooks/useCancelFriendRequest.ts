import { restoreSnapshot, snapshotQueryData } from '@Api/optimistic';
import {
	getAccessDeniedMessage,
	getBannedPrivilegeMessage,
	isBannedAccessError,
} from '@features/auth/public';
import { cancelFriendRequest } from '@features/friends/public/friendRequests';
import type { AuthorProfileType } from '@features/poems/public/types';
import { getUserProfileQueryKey } from '@features/users/public/userQueries';
import { eventBus } from '@root/core/events/eventBus';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AppErrorType } from '@Utils';

export function useCancelFriendRequest() {
	const queryClient = useQueryClient();

	const mutation = useMutation({
		mutationFn: (authorId: number) => cancelFriendRequest(authorId),
		onMutate: async (authorId) => {
			const queryKey = getUserProfileQueryKey(authorId);
			const previousProfile = await snapshotQueryData<AuthorProfileType>(queryClient, queryKey);

			if (previousProfile.data)
				queryClient.setQueryData<AuthorProfileType>(queryKey, {
					...previousProfile.data,
					isFriendRequester: false,
				});

			return { previousProfile, queryKey };
		},
		onError: (_error, _authorId, context) => {
			restoreSnapshot(queryClient, context?.previousProfile);
		},
		onSuccess: (_, authorId) => {
			void eventBus.publish('friendRequestCanceled', {
				authorId,
				occurredAt: new Date().toISOString(),
			});
		},
		onSettled: (_data, _error, _authorId, context) => {
			if (!context?.queryKey) return;
			const authorId = Number(context.queryKey.at(-1));
			if (!Number.isFinite(authorId)) return;
			void eventBus.publish('friendRequestCancelSettled', {
				authorId,
				occurredAt: new Date().toISOString(),
			});
		},
	});

	function getErrorMessage() {
		const err = mutation.error as AppErrorType | null;
		if (!err) return '';
		if (err.statusCode === 401 && isBannedAccessError(err)) {
			return getBannedPrivilegeMessage('manage friend requests');
		}
		if (err.statusCode === 404) return 'Request not found.';
		if (err.statusCode === 403) {
			return getAccessDeniedMessage({
				fallback: 'You cannot cancel this request.',
			});
		}
		return 'Error cancelling request.';
	}

	return {
		cancelFriendRequest: mutation.mutateAsync,
		isCancelling: mutation.isPending,
		errorMessage: getErrorMessage(),
	};
}
