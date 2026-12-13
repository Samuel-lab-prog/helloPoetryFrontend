import { poemKeys } from '@Api/poems/keys';
import { Box, Button, Flex, VStack } from '@chakra-ui/react';
import { getPoemsQueryPort } from '@core/ports/poems';
import { useIsAuthenticated } from '@features/auth/public/hooks/useIsAuthenticated';
import type { PaginatedPoemsType } from '@features/poems/public/types';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { HomeDiscoveryHeading } from './components/HomeDiscoveryHeading';
import { HomeFeed } from './components/HomeFeed';
import { HomeSearchControls } from './components/HomeSearchControls';
import { useHomeFeed } from './hooks/useHomeFeed';
import { POEMS_FEED_LIMIT, POEMS_FEED_LIMIT_UNAUTHENTICATED } from './utils/constants';

const DEFAULT_ORDER = 'createdAt:desc';
const SEARCH_PAGE_SIZE = 20;

function normalizeTags(tags: string[]) {
	const seen = new Set<string>();
	return tags
		.map((tag) => tag.trim())
		.filter((tag) => {
			const key = tag.toLocaleLowerCase();
			if (!tag || seen.has(key)) return false;
			seen.add(key);
			return true;
		})
		.slice(0, 5);
}

function parseOrder(value: string | null) {
	if (value === 'createdAt:asc' || value === 'title:asc' || value === 'title:desc') return value;
	return DEFAULT_ORDER;
}

function addTagToParams(params: URLSearchParams, tag: string) {
	const currentTags = normalizeTags(params.getAll('tag'));
	if (
		currentTags.length >= 5 ||
		currentTags.some((currentTag) => currentTag.toLocaleLowerCase() === tag.toLocaleLowerCase())
	)
		return;
	params.delete('tag');
	for (const currentTag of normalizeTags([...currentTags, tag])) params.append('tag', currentTag);
}

function syncTitleFromUrl(
	syncState: { current: { dirty: boolean } },
	title: string,
	setTitle: (title: string) => void,
) {
	if (!syncState.current.dirty) setTitle(title);
}

type UpdateSearchParams = (update: (params: URLSearchParams) => void, replace?: boolean) => void;

function useSearchTitle(queryTitle: string, updateSearchParams: UpdateSearchParams) {
	const [searchTitle, setSearchTitle] = useState(queryTitle);
	const syncState = useRef({ dirty: false, ignoreNextEmptyCommit: false });
	const setTitle = useCallback((value: string) => {
		syncState.current.dirty = true;
		syncState.current.ignoreNextEmptyCommit = false;
		setSearchTitle(value);
	}, []);
	const commitTitle = useCallback(
		(value: string) => {
			const shouldIgnoreEmptyCommit = !value && syncState.current.ignoreNextEmptyCommit;
			syncState.current.ignoreNextEmptyCommit = false;
			if (shouldIgnoreEmptyCommit) return;
			syncState.current.dirty = false;
			updateSearchParams((params) => {
				if (value) params.set('q', value);
				else params.delete('q');
			}, true);
		},
		[updateSearchParams],
	);
	const clearTitle = useCallback(() => {
		syncState.current.dirty = false;
		syncState.current.ignoreNextEmptyCommit = true;
		setSearchTitle('');
	}, []);

	useEffect(() => syncTitleFromUrl(syncState, queryTitle, setSearchTitle), [queryTitle]);

	return { searchTitle, setTitle, commitTitle, clearTitle };
}

export function HomePage() {
	const isAuthenticated = useIsAuthenticated();
	const [searchParams, setSearchParams] = useSearchParams();
	const latestSearchParams = useRef(new URLSearchParams(searchParams));
	const observedSearch = useRef(searchParams.toString());
	const pendingSearch = useRef<string | null>(null);
	const currentSearch = searchParams.toString();
	if (currentSearch !== observedSearch.current) {
		observedSearch.current = currentSearch;
		if (pendingSearch.current === null || pendingSearch.current === currentSearch) {
			latestSearchParams.current = new URLSearchParams(searchParams);
		}
		if (pendingSearch.current === currentSearch) pendingSearch.current = null;
	}
	const queryTitle = searchParams.get('q') ?? '';
	const selectedTags = useMemo(() => normalizeTags(searchParams.getAll('tag')), [searchParams]);
	const order = parseOrder(searchParams.get('order'));
	const updateSearchParams = useCallback(
		(update: (params: URLSearchParams) => void, replace = false) => {
			const next = new URLSearchParams(latestSearchParams.current);
			update(next);
			latestSearchParams.current = next;
			pendingSearch.current = next.toString();
			setSearchParams(next, { replace });
		},
		[setSearchParams],
	);
	const { searchTitle, setTitle, commitTitle, clearTitle } = useSearchTitle(
		queryTitle,
		updateSearchParams,
	);
	const setTags = useCallback(
		(tags: string[]) => {
			updateSearchParams((params) => {
				params.delete('tag');
				for (const tag of normalizeTags(tags)) params.append('tag', tag);
			});
		},
		[updateSearchParams],
	);
	const setOrder = useCallback(
		(value: string) => {
			updateSearchParams((params) => {
				if (value === DEFAULT_ORDER) params.delete('order');
				else params.set('order', value);
			});
		},
		[updateSearchParams],
	);
	const clearFilters = useCallback(() => {
		clearTitle();
		updateSearchParams((params) => {
			params.delete('q');
			params.delete('tag');
			params.delete('order');
		}, true);
	}, [clearTitle, updateSearchParams]);
	const addTag = useCallback(
		(tag: string) => updateSearchParams((params) => addTagToParams(params, tag)),
		[updateSearchParams],
	);

	const {
		poems: feedPoems,
		isError: isFeedError,
		isLoading: isFeedLoading,
		error: feedError,
	} = useHomeFeed({
		isAuthenticated,
		limit: isAuthenticated ? POEMS_FEED_LIMIT : POEMS_FEED_LIMIT_UNAUTHENTICATED,
	});
	const poemsQueryPort = getPoemsQueryPort();
	const isSearching = Boolean(queryTitle.trim() || selectedTags.length || order !== DEFAULT_ORDER);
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
			poemsQueryPort
				.getSearchQueryOptions({
					...searchFilters,
					cursor: pageParam,
				})
				.queryFn(),
		getNextPageParam: (lastPage) =>
			lastPage.hasMore ? (lastPage.nextCursor ?? undefined) : undefined,
		enabled: isSearching,
	});

	const displayedPoems = isSearching
		? (searchQuery.data?.pages.flatMap((page) => page.poems) ?? [])
		: feedPoems;
	const isLoading = isSearching ? searchQuery.isLoading : isFeedLoading;
	const hasError = isSearching ? searchQuery.isError : isFeedError;
	const error = isSearching ? searchQuery.error : feedError;
	return (
		<Flex direction='column' minH='100%'>
			<Flex
				as='main'
				layerStyle='mainPadded'
				direction='column'
				align='center'
				px={0}
				pb={{ base: 20, md: 12 }}
				flex='1'
				w='full'
				maxW='2xl'
				mx='auto'
			>
				<VStack as='section' w='full' align='stretch' gap={2}>
					<Box px={4} pt={{ base: 3, md: 5 }} pb={2}>
						<HomeDiscoveryHeading />
						<HomeSearchControls
							searchTitle={searchTitle}
							queryTitle={queryTitle}
							selectedTags={selectedTags}
							order={order}
							isSearching={isSearching}
							onTitleChange={setTitle}
							onTitleCommit={commitTitle}
							onSetTags={setTags}
							onSetOrder={setOrder}
							onAddTag={addTag}
							onClearFilters={clearFilters}
						/>
					</Box>

					<HomeFeed
						poems={displayedPoems}
						isLoading={isLoading}
						isError={hasError}
						isSearching={isSearching}
						error={error}
						onClearSearch={clearFilters}
						onTagClick={(tag) => setTags([...selectedTags, tag])}
					/>
					{isSearching && searchQuery.hasNextPage && (
						<Flex justify='center' px={4}>
							<Button
								variant='outline'
								onClick={() => searchQuery.fetchNextPage()}
								loading={searchQuery.isFetchingNextPage}
							>
								Load more poems
							</Button>
						</Flex>
					)}
				</VStack>
			</Flex>
		</Flex>
	);
}
