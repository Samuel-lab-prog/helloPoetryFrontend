import { poems } from '@Api/poems/endpoints';
import { poemKeys } from '@Api/poems/keys';
import type { PaginatedPoems as PaginatedPoemsType, SearchPoemsParams } from '@Api/poems/types';
import { getCurrentAuthCacheScope } from '@core/utils/authCacheScope';

export function getPoemQueryKey(poemId: number | string) {
	return poemKeys.byIdForViewer(String(poemId), getCurrentAuthCacheScope());
}

export function getPoemSearchQueryOptions(params: SearchPoemsParams) {
	const query = poems.getPoems.query(params);
	return {
		queryKey: poemKeys.search(params),
		queryFn: async () => (await query.queryFn()) as PaginatedPoemsType,
	};
}

export async function getRecentPoems({ limit }: { limit: number }) {
	const query = poems.getPoems.query({ limit, orderBy: 'createdAt', orderDirection: 'desc' });
	return (await query.queryFn()) as PaginatedPoemsType;
}
