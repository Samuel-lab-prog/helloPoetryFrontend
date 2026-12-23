import { type OptimisticSnapshot, restoreSnapshot, snapshotQueryData } from '@Api/optimistic';
import type { QueryClient } from '@tanstack/react-query';

import { buildCommentsKey } from './commentQueries';
import type { CommentPage, InfiniteComments, PoemCommentType } from './commentTypes';

export type CommentMutationParams = {
	id: number;
	parentId?: number;
};

export function updatePages(
	data: InfiniteComments | undefined,
	updater: (list: PoemCommentType[]) => PoemCommentType[],
) {
	if (!data) return data;
	return {
		...data,
		pages: data.pages.map((page) => ({
			...page,
			comments: updater(page.comments),
		})),
	};
}

export async function prepareCommentQueries(
	queryClient: QueryClient,
	poemId: number,
	authScope: string,
	parentId?: number,
) {
	const baseKey = buildCommentsKey(poemId, authScope);
	const repliesKey = parentId ? buildCommentsKey(poemId, authScope, parentId) : null;

	const previousBase = await snapshotQueryData<InfiniteComments>(queryClient, baseKey);
	const previousReplies = repliesKey
		? await snapshotQueryData<CommentPage>(queryClient, repliesKey)
		: undefined;

	return { previousBase, previousReplies, baseKey, repliesKey };
}

type CommentQueryContext = {
	previousBase: OptimisticSnapshot<InfiniteComments>;
	previousReplies?: OptimisticSnapshot<CommentPage>;
	baseKey: ReturnType<typeof buildCommentsKey>;
	repliesKey: ReturnType<typeof buildCommentsKey> | null;
};

export function restoreCommentQueries(queryClient: QueryClient, context?: CommentQueryContext) {
	if (!context) return;
	restoreSnapshot(queryClient, context.previousBase);
	restoreSnapshot(queryClient, context.previousReplies);
}

export function removeCommentFromList(list: PoemCommentType[], params: CommentMutationParams) {
	return list
		.filter((comment) => comment.id !== params.id)
		.map((comment) =>
			params.parentId && comment.id === params.parentId
				? {
						...comment,
						aggregateChildrenCount: Math.max(0, comment.aggregateChildrenCount - 1),
					}
				: comment,
		);
}
