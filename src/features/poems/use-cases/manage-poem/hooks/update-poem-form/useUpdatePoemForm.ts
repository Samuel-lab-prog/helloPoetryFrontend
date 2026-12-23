import { poems } from '@Api/poems/endpoints';
import { poemKeys } from '@Api/poems/keys';
import { toaster } from '@BaseComponents';
import { useAuthClientStore } from '@features/auth/public/stores/useAuthClientStore';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { findForbiddenWords } from '@Utils';
import { useState } from 'react';
import { useForm, type UseFormSetError } from 'react-hook-form';

import { updatePoemSchema, type UpdatePoemType } from '../../../../internal/forms/poemFormSchemas';
import { handleUpdatePoemError } from './handleUpdatePoemError';

type UpdatePoemFormOptions = {
	onSaved?: (values: UpdatePoemType, updatedAt: string) => void;
};

export function useUpdatePoemForm(options: UpdatePoemFormOptions = {}) {
	const queryClient = useQueryClient();
	const [generalError, setGeneralError] = useState('');
	const requesterRole = useAuthClientStore((state) => state.authClient?.role);

	const form = useForm<UpdatePoemType>({
		resolver: zodResolver(updatePoemSchema),
		mode: 'onChange',
	});

	const { mutateAsync, isPending } = useUpdatePoem();

	async function onSubmit(data: UpdatePoemType) {
		setGeneralError('');

		try {
			if (applyForbiddenWordsValidation(data, form.setError)) return;
			const result = await mutateAsync(data);
			const updatedAt =
				result.updatedAt instanceof Date
					? result.updatedAt.toISOString()
					: new Date(result.updatedAt).toISOString();
			form.reset({ ...data, expectedUpdatedAt: updatedAt });
			options.onSaved?.(data, updatedAt);
			queryClient.invalidateQueries({ queryKey: poemKeys.minimal() });
			queryClient.invalidateQueries({ queryKey: poemKeys.byId(String(data.id)) });
			const isPublished = data.status === 'published';
			const wasApprovedImmediately =
				isPublished && (requesterRole === 'admin' || requesterRole === 'moderator');
			toaster.create({
				type: 'success',
				title: 'Poem updated',
				description: isPublished
					? wasApprovedImmediately
						? 'Your poem was published and approved instantly.'
						: 'Your poem was updated and will be reviewed for moderation.'
					: 'Your poem was updated and saved as a draft.',
				duration: 5000,
				meta: {
					colorPalette: 'green',
				},
				closable: true,
			});
		} catch (err) {
			handleUpdatePoemError(err, form.setError, setGeneralError);
		}
	}

	return {
		handleSubmit: form.handleSubmit,
		reset: form.reset,
		formState: form.formState,
		control: form.control,
		watch: form.watch,
		setValue: form.setValue,
		getValues: form.getValues,
		onSubmit,
		isPending,
		generalError,
	};
}

function useUpdatePoem() {
	return useMutation({
		mutationFn: (updatedPoem: UpdatePoemType) =>
			poems.updatePoem.mutate({
				id: String(updatedPoem.id),
				expectedUpdatedAt: updatedPoem.expectedUpdatedAt,
				title: updatedPoem.title,
				excerpt: updatedPoem.excerpt,
				content: updatedPoem.content,
				tags: updatedPoem.tags,
				status: updatedPoem.status,
				visibility: updatedPoem.visibility,
				isCommentable: updatedPoem.isCommentable,
			}),
	});
}

function applyForbiddenWordsValidation(
	data: UpdatePoemType,
	setError: UseFormSetError<UpdatePoemType>,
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
