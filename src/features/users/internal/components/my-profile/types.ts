export type MyProfileViewModel = {
	id: number;
	nickname: string;
	name: string;
	bio: string;
	avatarUrl: string | null;
	blockedUsersIds: number[];
	email: string;
	stats: {
		poems: { id: number; title: string }[];
		commentsIds: number[];
		friends: { id: number }[];
	};
};
