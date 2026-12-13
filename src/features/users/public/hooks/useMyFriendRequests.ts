import { useAuthClientStore } from '@features/auth/public/stores/useAuthClientStore';
import {
	getFriendRequestsQueryOptions,
	type MyFriendRequestsType,
} from '@features/friends/public/friendRequests';
import { useQuery } from '@tanstack/react-query';

export function useMyFriendRequests(enabled = true) {
	const clientId = useAuthClientStore((state) => state.authClient?.id ?? null);

	const query = useQuery({
		...getFriendRequestsQueryOptions(),
		enabled: enabled && !!clientId,
		staleTime: Infinity,
	});

	return {
		requests: (query.data ?? { sent: [], received: [] }) as MyFriendRequestsType,
		isLoading: query.isLoading,
		isError: query.isError,
		error: query.error,
		refetch: query.refetch,
	};
}

export type { MyFriendRequestsType };
