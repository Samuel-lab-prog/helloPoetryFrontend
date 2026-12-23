import { poemKeys } from '@Api/poems/keys';
import { getPoemSearchQueryOptions } from '@features/poems/public/poemQueries';
import type { PaginatedPoemsType } from '@features/poems/public/types';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

const SEARCH_PAGE_SIZE = 20;

export function useHomePoemSearch({
	order,
	queryTitle,
	selectedTags,
	isSearching,
}: {
	order: string;
	queryTitle: string;
	selectedTags: string[];
	isSearching: boolean;
}) {
	const searchFilters = useMemo(() => {
		const [orderBy, orderDirection] = order.split(':') as ['createdAt' | 'title', 'asc' | 'desc'];
		return {
			limit: SEARCH_PAGE_SIZE,
			searchTitle: queryTitle.trim() || undefined,
			tags: selectedTags.length ? selectedTags : undefined,
			orderBy,
			orderDirection,
		};
	}, [order, queryTitle, selectedTags]);
	const searchQuery = useInfiniteQuery<
		PaginatedPoemsType,
		Error,
		{ pages: PaginatedPoemsType[]; pageParams: (number | undefined)[] },
		readonly unknown[],
		number | undefined
	>({
		queryKey: poemKeys.search(searchFilters),
		initialPageParam: undefined,
		queryFn: ({ pageParam }) =>
			getPoemSearchQueryOptions({ ...searchFilters, cursor: pageParam }).queryFn(),
		getNextPageParam: (lastPage) =>
			lastPage.hasMore ? (lastPage.nextCursor ?? undefined) : undefined,
		enabled: isSearching,
	});

	return searchQuery;
}
