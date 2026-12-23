import { useAuthClientStore } from '@features/auth/public';
import { blockUser, unblockUser } from '@features/friends/public/friendRequests';
import { getUserProfileQueryKey } from '@features/users/public/userQueries';
import { useMutation, useQueryClient } from '@tanstack/react-query';

export function useUserBlocking() {
	const queryClient = useQueryClient();
	const clientId = useAuthClientStore((state) => state.authClient?.id ?? null);
	const mutation = useMutation({
		mutationFn: async ({ userId, blocked }: { userId: number; blocked: boolean }) => {
			if (blocked) await unblockUser(userId);
			else await blockUser(userId);
		},
		onSuccess: async (_data, { userId }) => {
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: getUserProfileQueryKey(userId) }),
				...(clientId
					? [queryClient.invalidateQueries({ queryKey: getUserProfileQueryKey(clientId) })]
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
