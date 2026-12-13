import { friends } from '@Api/friends/endpoints';
import { friendsKeys } from '@Api/friends/keys';

export type FriendRequestResult = {
	id: number;
	requesterId: number;
	addresseeId: number;
	createdAt: string;
};

export type MyFriendRequestsType = {
	sent: {
		addresseeId: number;
		addresseeName: string;
		addresseeNickname: string;
		addresseeAvatarUrl: string | null;
	}[];
	received: {
		requesterId: number;
		requesterName: string;
		requesterNickname: string;
		requesterAvatarUrl: string | null;
	}[];
};

export const getFriendRequestsQueryKey = () => friendsKeys.requests();

export function getFriendRequestsQueryOptions() {
	return {
		queryKey: friendsKeys.requests(),
		queryFn: async () =>
			(await friends.getMyFriendRequests.query().queryFn()) as MyFriendRequestsType,
	};
}

export const sendFriendRequest = (userId: number) =>
	friends.sendFriendRequest.mutate(String(userId)) as Promise<FriendRequestResult>;
export const blockUser = async (userId: number) => {
	await friends.blockUser.mutate(String(userId));
};
export const unblockUser = async (userId: number) => {
	await friends.unblockUser.mutate(String(userId));
};
export const cancelFriendRequest = async (userId: number) => {
	await friends.cancelFriendRequest.mutate(String(userId));
};
export const acceptFriendRequest = async (userId: number) => {
	await friends.acceptFriendRequest.mutate(String(userId));
};
export const rejectFriendRequest = async (userId: number) => {
	await friends.rejectFriendRequest.mutate(String(userId));
};
