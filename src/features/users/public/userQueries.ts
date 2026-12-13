import { userKeys } from '@Api/users/keys';

export const getUserProfileQueryKey = (userId: number | string) => userKeys.profile(String(userId));
