import { interactions } from '@Api/interactions/endpoints';
import { interactionsKeys } from '@Api/interactions/keys';
import { eventBus } from '@root/core/events/eventBus';
import {
	createQueryClientWrapper,
	createTestQueryClient,
} from '@root/core/testing/renderHookWithQueryClient';
import * as poemsPublic from '@root/features/poems/public/poemQueries';
import {
	clearTestAuthClient,
	setTestAuthClient,
	setTestAuthStatus,
} from '@root/test-support/authClientStore';
import { renderHook } from '@testing-library/react';
import { vi } from 'vitest';

import { type PoemCommentType, usePoemComments } from '../usePoemComments';
import {
	commentPage,
	getPoemKey,
	type InfiniteComments,
	poemId,
	replyComment,
	rootComment,
	seedRootComments,
} from './fixtures';

function mockCommentsQuery(comments: PoemCommentType[] = [rootComment]) {
	return vi.spyOn(interactions.getPoemComments, 'query').mockImplementation((requestedPoemId) => ({
		queryKey: interactionsKeys.commentsByPoem(requestedPoemId),
		queryFn: () => Promise.resolve(commentPage(comments)),
	}));
}

function mockCommentsFailure(error: unknown) {
	return vi.spyOn(interactions.getPoemComments, 'query').mockImplementation((requestedPoemId) => ({
		queryKey: interactionsKeys.commentsByPoem(requestedPoemId),
		queryFn: () => Promise.reject(error),
	}));
}

export function makePoemCommentsScenario() {
	vi.spyOn(poemsPublic, 'getPoemQueryKey').mockImplementation(getPoemKey);

	const queryClient = createTestQueryClient();
	const scenario = {
		queryClient,
		mocks: {} as Record<string, unknown>,
		asLoggedOutVisitor() {
			clearTestAuthClient();
			return scenario;
		},
		asAuthenticatedUser() {
			setTestAuthClient();
			return scenario;
		},
		asBannedUser() {
			setTestAuthStatus('banned');
			return scenario;
		},
		withComments(comments: PoemCommentType[] = [rootComment]) {
			scenario.mocks.commentsQuery = mockCommentsQuery(comments);
			return scenario;
		},
		withCommentsFailure(error: unknown = new Error('comments failed')) {
			scenario.mocks.commentsQuery = mockCommentsFailure(error);
			return scenario;
		},
		withReplies(replies: PoemCommentType[] = [replyComment]) {
			scenario.mocks.commentsQuery = mockCommentsQuery(replies);
			return scenario;
		},
		withCachedRootComments(comments: PoemCommentType[] = [rootComment]) {
			seedRootComments(queryClient, comments);
			return scenario;
		},
		withCreateCommentSuccess() {
			scenario.mocks.createComment = vi
				.spyOn(interactions.commentPoem, 'mutate')
				.mockResolvedValue();
			return scenario;
		},
		withCreateCommentFailure(error: unknown = new Error('create failed')) {
			scenario.mocks.createComment = vi
				.spyOn(interactions.commentPoem, 'mutate')
				.mockRejectedValue(error);
			return scenario;
		},
		withDeleteCommentFailure(error: unknown = new Error('delete failed')) {
			const rejection = typeof error === 'string' ? new Error(error) : error;
			scenario.mocks.deleteComment = vi
				.spyOn(interactions.deleteComment, 'mutate')
				.mockRejectedValue(rejection);
			return scenario;
		},
		withLikeCommentFailure(error: unknown = new Error('like failed')) {
			scenario.mocks.likeComment = vi
				.spyOn(interactions.likeComment, 'mutate')
				.mockRejectedValue(error);
			return scenario;
		},
		withLikeCommentSuccess() {
			scenario.mocks.likeComment = vi
				.spyOn(interactions.likeComment, 'mutate')
				.mockResolvedValue(undefined);
			return scenario;
		},
		withUnlikeCommentSuccess() {
			scenario.mocks.unlikeComment = vi
				.spyOn(interactions.unlikeComment, 'mutate')
				.mockResolvedValue(undefined);
			return scenario;
		},
		withUnlikeCommentFailure(error: unknown = new Error('unlike failed')) {
			scenario.mocks.unlikeComment = vi
				.spyOn(interactions.unlikeComment, 'mutate')
				.mockRejectedValue(error);
			return scenario;
		},
		watchingCommentCreatedEvents() {
			scenario.mocks.commentCreatedEvent = vi.spyOn(eventBus, 'publish').mockResolvedValue();
			return scenario;
		},
		render(options: { enabled?: boolean } = {}) {
			return renderHook(() => usePoemComments(poemId, options), {
				wrapper: createQueryClientWrapper(queryClient),
			});
		},
		renderDisabled() {
			return scenario.render({ enabled: false });
		},
		getCachedRootComments() {
			return queryClient.getQueryData<InfiniteComments>(
				interactionsKeys.commentsByPoem(String(poemId), {
					authScope: 'user:123:active',
				}),
			);
		},
		seedReplies(parentId: number, comments: PoemCommentType[] = [replyComment]) {
			queryClient.setQueryData(
				interactionsKeys.commentsByPoem(String(poemId), {
					authScope: 'user:123:active',
					parentId: String(parentId),
				}),
				{ comments, hasMore: false },
			);
			return scenario;
		},
		getCachedReplies(parentId: number) {
			return queryClient.getQueryData<{ comments: PoemCommentType[] }>(
				interactionsKeys.commentsByPoem(String(poemId), {
					authScope: 'user:123:active',
					parentId: String(parentId),
				}),
			);
		},
	};

	return scenario;
}
