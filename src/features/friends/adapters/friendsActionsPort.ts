import { friends } from '@Api/friends/endpoints';
import { friendsKeys } from '@Api/friends/keys';
import type { FriendRequestResult, FriendsActionsPort } from '@core/ports/friends';

export const friendsActionsPort: FriendsActionsPort = {
	sendFriendRequest: (authorId) =>
		friends.sendFriendRequest.mutate(String(authorId)) as Promise<FriendRequestResult>,
	blockUser: async (userId) => {
		await friends.blockUser.mutate(String(userId));
	},
	unblockUser: async (userId) => {
		await friends.unblockUser.mutate(String(userId));
	},
	cancelFriendRequest: async (authorId) => {
		await friends.cancelFriendRequest.mutate(String(authorId));
	},
	acceptFriendRequest: async (requesterId) => {
		await friends.acceptFriendRequest.mutate(String(requesterId));
	},
	rejectFriendRequest: async (requesterId) => {
		await friends.rejectFriendRequest.mutate(String(requesterId));
	},
	getRequestsKey: () => friendsKeys.requests(),
};
