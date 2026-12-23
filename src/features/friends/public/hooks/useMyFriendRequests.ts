import { useAuthClientStore } from '@features/auth/public/stores/useAuthClientStore';
import { useQuery } from '@tanstack/react-query';

import { getFriendRequestsQueryOptions } from '../friendRequests';

export type { MyFriendRequestsType } from '../friendRequests';

export function useMyFriendRequests(enabled = true) {
	const clientId = useAuthClientStore((state) => state.authClient?.id ?? null);

	const query = useQuery({
		...getFriendRequestsQueryOptions(),
		enabled: enabled && !!clientId,
		staleTime: Infinity,
	});

	return {
		requests: query.data ?? { sent: [], received: [] },
		isLoading: query.isLoading,
		isError: query.isError,
		error: query.error,
		refetch: query.refetch,
	};
}
