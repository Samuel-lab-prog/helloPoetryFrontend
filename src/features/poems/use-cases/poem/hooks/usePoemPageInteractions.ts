import type { FullPoem } from '@Api/poems/types';
import { toaster } from '@BaseComponents';
import { getBannedPrivilegeMessage, getSuspendedPrivilegeMessage } from '@features/auth/public';
import { usePoemComments, usePoemLike } from '@features/interactions/public';
import { findForbiddenWords } from '@Utils';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useSavedPoems } from '../../../public/hooks/useManageSavedPoems';

export function usePoemPageInteractions({
	poemId,
	poem,
	authClientId,
	isBanned,
	isSuspended,
	isInteractionBlocked,
}: {
	poemId: number;
	poem: FullPoem | undefined;
	authClientId: number;
	isBanned: boolean;
	isSuspended: boolean;
	isInteractionBlocked: boolean;
}) {
	const isAuthenticated = authClientId > 0;
	const [commentInput, setCommentInput] = useState('');
	const [commentInputError, setCommentInputError] = useState('');
	const {
		comments,
		isLoadingComments,
		isCommentsError,
		hasMoreComments,
		isLoadingMoreComments,
		loadMoreComments,
		createComment,
		isCreatingComment,
		commentsError,
		createCommentError,
		deleteComment,
		isDeletingComment,
		deleteCommentError,
		likeCommentError,
		likeComment,
		unlikeComment,
		updatingLikeCommentIds,
		authScope,
		fetchReplies,
		prefetchReplies,
	} = usePoemComments(poemId, {
		enabled: isAuthenticated && !isSuspended && !isBanned && !!poem && !isInteractionBlocked,
	});
	const { likePoem, unlikePoem, isUpdatingLike, likeError } = usePoemLike(poemId);
	const { savedPoems, savePoem, unsavePoem, updatingSavedPoemId, saveError } = useSavedPoems(
		authClientId > 0,
	);

	const isSaved = useMemo(
		() => savedPoems.some((savedPoem: { id: number }) => savedPoem.id === poemId),
		[savedPoems, poemId],
	);
	const loadingReplyParentsRef = useRef<Set<number>>(new Set());
	const attemptedReplyParentsRef = useRef<Set<number>>(new Set());
	const shownErrorsRef = useRef<Record<string, string>>({});

	const likedPoem = poem?.stats?.likedByCurrentUser ?? false;
	const commentRestrictionMessage = isBanned
		? getBannedPrivilegeMessage('view or write comments')
		: isSuspended
			? getSuspendedPrivilegeMessage('view or write comments')
			: '';

	useEffect(() => {
		for (const parent of comments) {
			if (parent.aggregateChildrenCount <= 0) continue;
			if (attemptedReplyParentsRef.current.has(parent.id)) continue;
			if (loadingReplyParentsRef.current.has(parent.id)) continue;

			loadingReplyParentsRef.current.add(parent.id);
			attemptedReplyParentsRef.current.add(parent.id);
			void fetchReplies(parent.id)
				.catch(() => {
					toaster.create({
						type: 'error',
						title: 'Error loading replies',
						description: 'Could not fetch some replies.',
						closable: true,
					});
				})
				.finally(() => loadingReplyParentsRef.current.delete(parent.id));
		}
	}, [comments, fetchReplies]);

	const showErrorToast = useCallback((key: string, message: string) => {
		if (!message) return;
		if (shownErrorsRef.current[key] === message) return;
		shownErrorsRef.current[key] = message;
		toaster.create({
			type: 'error',
			title: 'Operation failed',
			description: message,
			closable: true,
		});
	}, []);

	useEffect(() => {
		showErrorToast('likeError', likeError);
	}, [likeError, showErrorToast]);

	useEffect(() => {
		showErrorToast('saveError', saveError);
	}, [saveError, showErrorToast]);

	useEffect(() => {
		showErrorToast('createCommentError', createCommentError);
	}, [createCommentError, showErrorToast]);

	useEffect(() => {
		showErrorToast('deleteCommentError', deleteCommentError);
	}, [deleteCommentError, showErrorToast]);

	useEffect(() => {
		showErrorToast('likeCommentError', likeCommentError);
	}, [likeCommentError, showErrorToast]);

	const handlePublishComment = useCallback(async () => {
		if (commentRestrictionMessage) return;
		if (isInteractionBlocked) return;
		const content = commentInput.trim();
		if (!content) return;
		const forbiddenWordsFound = findForbiddenWords(content);
		if (forbiddenWordsFound.length > 0) {
			setCommentInputError(`Remove forbidden words: ${forbiddenWordsFound.join(', ')}`);
			return;
		}

		try {
			await createComment({ content });
			setCommentInput('');
			setCommentInputError('');
			toaster.create({
				type: 'success',
				title: 'Comment published',
				closable: true,
			});
		} catch {
			// Error handled by createCommentError + consolidated toast.
		}
	}, [commentInput, commentRestrictionMessage, createComment, isInteractionBlocked]);

	const handleCommentInputChange = useCallback(
		(value: string) => {
			setCommentInput(value);
			if (commentInputError) setCommentInputError('');
		},
		[commentInputError],
	);

	const handleTogglePoemLike = useCallback(async () => {
		if (isBanned) {
			showErrorToast('likeError', getBannedPrivilegeMessage('like poems'));
			return;
		}
		if (isSuspended) {
			showErrorToast('likeError', getSuspendedPrivilegeMessage('like poems'));
			return;
		}
		if (isInteractionBlocked) return;
		if (isUpdatingLike) return;

		try {
			if (likedPoem) {
				await unlikePoem();
				return;
			}

			await likePoem();
		} catch {
			// Error handled by likeError + consolidated toast.
		}
	}, [
		isInteractionBlocked,
		isBanned,
		isSuspended,
		isUpdatingLike,
		likedPoem,
		likePoem,
		showErrorToast,
		unlikePoem,
	]);

	const handleToggleSavePoem = useCallback(async () => {
		if (poem?.author.id === authClientId) return;
		if (isBanned) {
			showErrorToast('saveError', getBannedPrivilegeMessage('save poems'));
			return;
		}
		if (isInteractionBlocked) return;
		if (updatingSavedPoemId === poemId) return;
		try {
			if (isSaved) {
				await unsavePoem(poemId);
				return;
			}

			await savePoem(poemId);
		} catch {
			// Error handled by saveError + consolidated toast.
		}
	}, [
		authClientId,
		poem?.author.id,
		isBanned,
		isInteractionBlocked,
		isSaved,
		poemId,
		savePoem,
		showErrorToast,
		unsavePoem,
		updatingSavedPoemId,
	]);

	return {
		comments,
		isLoadingComments,
		isCommentsError,
		hasMoreComments,
		isLoadingMoreComments,
		loadMoreComments,
		createComment,
		isCreatingComment,
		commentsError,
		deleteComment,
		isDeletingComment,
		likeComment,
		unlikeComment,
		updatingLikeCommentIds,
		authScope,
		fetchReplies,
		prefetchReplies,
		isUpdatingLike,
		updatingSavedPoemId,
		isSaved,
		likedPoem,
		commentRestrictionMessage,
		commentInput,
		commentInputError,
		handlePublishComment,
		handleCommentInputChange,
		handleTogglePoemLike,
		handleToggleSavePoem,
	};
}
