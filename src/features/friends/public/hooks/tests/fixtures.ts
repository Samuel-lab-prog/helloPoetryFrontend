import type { AuthorProfileType } from '@root/features/poems/public/types';
import type { QueryClient } from '@tanstack/react-query';

export const requesterId = 77;
export const authorId = 88;

export const authorProfile: AuthorProfileType = {
	id: authorId,
	nickname: 'author',
	name: 'Author',
	bio: null,
	avatarUrl: null,
	role: 'author',
	status: 'active',
	poems: [],
	stats: {
		poemsCount: 1,
		commentsCount: 0,
		friendsCount: 0,
	},
	isFriend: false,
	hasBlockedRequester: false,
	isBlockedByRequester: false,
	isFriendRequester: false,
	hasIncomingFriendRequest: true,
};

export function getProfileKey(id: number | string) {
	return ['users', 'profile', String(id)] as const;
}

export function getRequestsKey() {
	return ['friends', 'requests'] as const;
}

export function seedAuthorProfile(
	queryClient: QueryClient,
	profile: typeof authorProfile = authorProfile,
) {
	queryClient.setQueryData(getProfileKey(profile.id), profile);
}
