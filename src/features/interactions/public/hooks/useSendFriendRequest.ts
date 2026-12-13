import { restoreSnapshot, snapshotQueryData } from '@Api/optimistic';
import {
	getAccessDeniedMessage,
	getBannedPrivilegeMessage,
	isBannedAccessError,
} from '@features/auth/public';
import { sendFriendRequest } from '@features/friends/public/friendRequests';
import type { AuthorProfileType } from '@features/poems/public/types';
import { getUserProfileQueryKey } from '@features/users/public/userQueries';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AppErrorType } from '@Utils';

export function useSendFriendRequest() {
	const queryClient = useQueryClient();

	const mutation = useMutation({
		mutationFn: (authorId: number) => sendFriendRequest(authorId),
		onMutate: async (authorId) => {
			const queryKey = getUserProfileQueryKey(authorId);
			const previousProfile = await snapshotQueryData<AuthorProfileType>(queryClient, queryKey);

			if (previousProfile.data) {
				queryClient.setQueryData<AuthorProfileType>(queryKey, {
					...previousProfile.data,
					isFriendRequester: true,
					hasIncomingFriendRequest: false,
				});
			}

			return { previousProfile, queryKey };
		},
		onError: (_error, _authorId, context) => {
			restoreSnapshot(queryClient, context?.previousProfile);
		},
		onSuccess: (_, authorId) => {
			queryClient.invalidateQueries({ queryKey: getUserProfileQueryKey(authorId) });
		},
		onSettled: (_data, _error, _authorId, context) => {
			if (context?.queryKey) {
				queryClient.invalidateQueries({ queryKey: context.queryKey });
			}
		},
	});

	function getErrorMessage() {
		const err = mutation.error as AppErrorType | null;
		if (!err) return '';

		if (err.statusCode === 401 && isBannedAccessError(err)) {
			return getBannedPrivilegeMessage('send friend requests');
		}
		if (err.statusCode === 409) return 'Request already sent or relationship already exists.';
		if (err.statusCode === 403) {
			return getAccessDeniedMessage({
				fallback: 'You cannot send a request to this user.',
			});
		}
		if (err.statusCode === 404) return 'Author not found.';
		return 'Error sending friend request.';
	}

	return {
		sendFriendRequest: mutation.mutateAsync,
		isSending: mutation.isPending,
		errorMessage: getErrorMessage(),
		reset: mutation.reset,
	};
}
