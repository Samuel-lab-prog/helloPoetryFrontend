import { getFriendsActionsPort } from '@core/ports/friends';
import { getUsersCachePort } from '@core/ports/users';
import { useAuthClientStore } from '@features/auth/public';
import { useMutation, useQueryClient } from '@tanstack/react-query';

export function useUserBlocking() {
	const queryClient = useQueryClient();
	const clientId = useAuthClientStore((state) => state.authClient?.id ?? null);
	const friendsActions = getFriendsActionsPort();
	const usersCache = getUsersCachePort();
	const mutation = useMutation({
		mutationFn: async ({ userId, blocked }: { userId: number; blocked: boolean }) => {
			if (blocked) await friendsActions.unblockUser(userId);
			else await friendsActions.blockUser(userId);
		},
		onSuccess: async (_data, { userId }) => {
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: usersCache.getProfileKey(userId) }),
				...(clientId
					? [queryClient.invalidateQueries({ queryKey: usersCache.getProfileKey(clientId) })]
					: []),
			]);
		},
	});

	return {
		blockUser: (userId: number) => mutation.mutate({ userId, blocked: false }),
		unblockUser: (userId: number) => mutation.mutate({ userId, blocked: true }),
		isBlockingUser: (userId: number) => mutation.isPending && mutation.variables?.userId === userId,
		errorMessage: mutation.error ? 'Could not update the blocked user list. Try again.' : '',
	};
}
