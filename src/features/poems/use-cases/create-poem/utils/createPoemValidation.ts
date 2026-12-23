import {
	getAccessDeniedMessage,
	getBannedPrivilegeMessage,
	isBannedAccessError,
} from '@features/auth/public';
import { type AppErrorType, findForbiddenWords } from '@Utils';
import type { UseFormSetError } from 'react-hook-form';

import type { CreatePoemType } from '../../../internal/forms/poemFormSchemas';

export function handleCreatePoemError(
	err: unknown,
	setError: UseFormSetError<CreatePoemType>,
	setGeneralError: (msg: string) => void,
) {
	const error = err as AppErrorType;
	const status = error?.statusCode;
	const lowerMessage = error?.message?.toLowerCase() ?? '';

	if (status === 401) {
		if (isBannedAccessError(error)) {
			setGeneralError(getBannedPrivilegeMessage('create poems'));
			return;
		}
		setGeneralError('You do not have permission to create poems.');
		return;
	}

	if (status === 403) {
		if (lowerMessage.includes('assign or mention themselves')) {
			setError('toUserIds', {
				type: 'manual',
				message: 'You cannot dedicate the poem to yourself.',
			});
			return;
		}

		if (lowerMessage.includes('author is not active')) {
			setGeneralError(
				getAccessDeniedMessage({
					fallback: 'Your account must be active to create poems.',
					suspendedAction: 'create poems',
				}),
			);
			return;
		}

		setGeneralError(
			getAccessDeniedMessage({
				fallback: 'You do not have permission to create this poem.',
				suspendedAction: 'create poems',
			}),
		);
		return;
	}

	if (status === 409) {
		if (
			lowerMessage.includes('same title') ||
			lowerMessage.includes('slug') ||
			lowerMessage.includes('title')
		) {
			setError('title', {
				type: 'manual',
				message: 'You already have a poem with this title.',
			});
			return;
		}

		setGeneralError('Conflict while creating the poem. Review the data and try again.');
		return;
	}

	if (status === 422) {
		if (mapCreatePoemValidationError(lowerMessage, setError)) return;
		setGeneralError('Invalid data. Check the fields and try again.');
		return;
	}

	setGeneralError('Error creating the poem. Please try again later.');
}

function mapCreatePoemValidationError(
	lowerMessage: string,
	setError: UseFormSetError<CreatePoemType>,
) {
	if (!lowerMessage) return false;

	if (lowerMessage.includes('title')) {
		setError('title', { type: 'manual', message: 'Invalid title.' });
		return true;
	}

	if (lowerMessage.includes('excerpt') || lowerMessage.includes('summary')) {
		setError('excerpt', { type: 'manual', message: 'Invalid summary.' });
		return true;
	}

	if (lowerMessage.includes('content')) {
		setError('content', { type: 'manual', message: 'Invalid content.' });
		return true;
	}

	if (lowerMessage.includes('tag')) {
		setError('tags', { type: 'manual', message: 'Invalid tags.' });
		return true;
	}

	if (lowerMessage.includes('status')) {
		setError('status', { type: 'manual', message: 'Invalid status.' });
		return true;
	}

	if (lowerMessage.includes('visibility')) {
		setError('visibility', { type: 'manual', message: 'Invalid visibility.' });
		return true;
	}

	if (lowerMessage.includes('commentable') || lowerMessage.includes('comments')) {
		setError('isCommentable', {
			type: 'manual',
			message: 'Invalid comments setting.',
		});
		return true;
	}

	if (
		lowerMessage.includes('dedicated users') ||
		lowerMessage.includes('mentioned users') ||
		lowerMessage.includes('touserids') ||
		lowerMessage.includes('invalid users')
	) {
		setError('toUserIds', {
			type: 'manual',
			message: 'Select only active and valid users for dedication.',
		});
		return true;
	}

	return false;
}

export function applyForbiddenWordsValidation(
	data: CreatePoemType,
	setError: UseFormSetError<CreatePoemType>,
) {
	let hasError = false;
	const fields: Array<{ key: 'title' | 'excerpt' | 'content'; value: string }> = [
		{ key: 'title', value: data.title },
		{ key: 'excerpt', value: data.excerpt },
		{ key: 'content', value: data.content },
	];

	for (const field of fields) {
		const forbiddenWordsFound = findForbiddenWords(field.value);
		if (forbiddenWordsFound.length === 0) continue;
		hasError = true;
		setError(field.key, {
			type: 'manual',
			message: `Remove forbidden words: ${forbiddenWordsFound.join(', ')}`,
		});
	}

	for (const tag of data.tags ?? []) {
		const forbiddenWordsFound = findForbiddenWords(tag);
		if (forbiddenWordsFound.length === 0) continue;
		hasError = true;
		setError('tags', {
			type: 'manual',
			message: `Tag contains forbidden words: ${forbiddenWordsFound.join(', ')}`,
		});
		break;
	}

	return hasError;
}
