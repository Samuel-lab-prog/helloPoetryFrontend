import {
	getAccessDeniedMessage,
	getBannedPrivilegeMessage,
	isBannedAccessError,
} from '@features/auth/public';
import type { AppErrorType } from '@Utils';

export function getCreateCommentErrorMessage(error: AppErrorType | null) {
	if (!error) return '';
	if (error.statusCode === 401 && isBannedAccessError(error)) {
		return getBannedPrivilegeMessage('write comments');
	}
	if (error.statusCode === 404) return 'Poem not found.';
	if (error.statusCode === 403) {
		return getAccessDeniedMessage({
			fallback: 'You cannot comment on this poem.',
			suspendedAction: 'write comments',
		});
	}
	if (error.statusCode === 422) return 'Invalid comment (1-3000 chars).';
	return 'Error sending comment.';
}

export function getCommentsErrorMessage(error: AppErrorType | null) {
	if (!error) return '';
	if (error.statusCode === 401 && isBannedAccessError(error)) {
		return getBannedPrivilegeMessage('view comments');
	}
	if (error.statusCode === 403) {
		return getAccessDeniedMessage({
			fallback: 'You cannot view comments for this poem.',
			suspendedAction: 'view comments',
		});
	}
	if (error.statusCode === 404) return 'Poem not found.';
	return 'We could not load comments right now. Please try again in a moment, or refresh the page.';
}

export function getDeleteCommentErrorMessage(error: AppErrorType | null) {
	if (!error) return '';
	if (error.statusCode === 401 && isBannedAccessError(error)) {
		return getBannedPrivilegeMessage('delete comments');
	}
	if (error.statusCode === 403) {
		return getAccessDeniedMessage({
			fallback: 'You cannot delete this comment.',
			suspendedAction: 'delete comments',
		});
	}
	if (error.statusCode === 404) return 'Comment not found.';
	return 'Error deleting comment.';
}

export function getToggleLikeErrorMessage(error: AppErrorType | null) {
	if (!error) return '';
	if (error.statusCode === 401 && isBannedAccessError(error)) {
		return getBannedPrivilegeMessage('like comments');
	}
	if (error.statusCode === 404) return 'Comment not found.';
	if (error.statusCode === 409) return '';
	if (error.statusCode === 403) {
		return getAccessDeniedMessage({
			fallback: 'You cannot like this comment.',
			suspendedAction: 'like comments',
		});
	}
	return 'Error updating comment like.';
}
