import {
	getAccessDeniedMessage,
	getBannedPrivilegeMessage,
	isBannedAccessError,
} from '@features/auth/public';
import type { AppErrorType } from '@Utils';
import type { UseFormSetError } from 'react-hook-form';

import type { UpdatePoemType } from '../../../../internal/forms/poemFormSchemas';

export function handleUpdatePoemError(
	err: unknown,
	setError: UseFormSetError<UpdatePoemType>,
	setGeneralError: (msg: string) => void,
) {
	const error = err as AppErrorType;
	const status = error?.statusCode;
	const message = normalizeErrorMessage(error?.message);

	if (status === 401) {
		if (isBannedAccessError(error)) {
			setGeneralError(getBannedPrivilegeMessage('update poems'));
			return;
		}
		setGeneralError('You do not have permission to update poems.');
		return;
	}

	if (status === 403) {
		if (message.includes('not active')) {
			setGeneralError(
				getAccessDeniedMessage({
					fallback: 'Your account must be active to update poems.',
					suspendedAction: 'update poems',
				}),
			);
			return;
		}
		if (message.includes('not the author')) {
			setGeneralError('You can only update your own poems.');
			return;
		}
		if (message.includes('published')) {
			setGeneralError('Published poems cannot be updated.');
			return;
		}
		if (message.includes('removed')) {
			setGeneralError('Removed poems cannot be updated.');
			return;
		}
		setGeneralError(
			getAccessDeniedMessage({
				fallback: 'You do not have permission to update this poem.',
				suspendedAction: 'update poems',
			}),
		);
		return;
	}

	if (status === 404) {
		setGeneralError('Poem not found.');
		return;
	}

	if (status === 409 && message.includes('changed')) {
		setGeneralError(
			'This poem changed. Copy your changes, then reload the latest version before saving.',
		);
		return;
	}

	if (status === 409 && (message.includes('slug') || message.includes('title'))) {
		setError('title', {
			type: 'manual',
			message: 'A poem already exists with this new title.',
		});
		return;
	}

	if (status === 422) {
		setGeneralError('Invalid data. Check the fields and try again.');
		return;
	}

	setGeneralError('Error updating poem. Please try again later.');
}

function normalizeErrorMessage(message: unknown) {
	if (typeof message === 'string') return message;
	if (Array.isArray(message)) {
		return message.filter((part): part is string => typeof part === 'string').join(' ');
	}
	return '';
}
