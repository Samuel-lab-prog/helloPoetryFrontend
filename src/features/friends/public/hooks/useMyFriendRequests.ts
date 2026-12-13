import { friends } from '@Api/friends/endpoints';
import { friendsKeys } from '@Api/friends/keys';
import { useAuthClientStore } from '@features/auth/public/stores/useAuthClientStore';
import { useQuery } from '@tanstack/react-query';
export type { MyFriendRequestsType } from '../friendRequests';

export function useMyFriendRequests(enabled = true) {
	const clientId = useAuthClientStore((state) => state.authClient?.id ?? null);

	const query = useQuery({
		queryKey: friendsKeys.requests(),
		enabled: enabled && !!clientId,
		staleTime: Infinity,
		queryFn: () => friends.getMyFriendRequests.query().queryFn(),
	});

	return {
		requests: query.data ?? { sent: [], received: [] },
		isLoading: query.isLoading,
		isError: query.isError,
		error: query.error,
		refetch: query.refetch,
	};
}
