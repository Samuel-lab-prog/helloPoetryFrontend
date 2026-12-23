import { poems } from '@Api/poems/endpoints';
import type { CreatePoemResult } from '@Api/poems/types';
import { toaster } from '@BaseComponents';
import { zodResolver } from '@hookform/resolvers/zod';
import { eventBus } from '@root/core/events/eventBus';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { createPoemSchema, type CreatePoemType } from '../../../internal/forms/poemFormSchemas';
import {
	applyForbiddenWordsValidation,
	handleCreatePoemError,
} from '../utils/createPoemValidation';

type CreatePoemPayload = Omit<CreatePoemType, 'audio'>;

type UseCreatePoemFormOptions = {
	onCreated?: (poem: CreatePoemResult, data: CreatePoemType) => Promise<void> | void;
	onPersisted?: (poem: CreatePoemResult, data: CreatePoemType) => void;
};

export function useCreatePoemForm(options: UseCreatePoemFormOptions = {}) {
	const [generalError, setGeneralError] = useState('');
	const [persistedPoem, setPersistedPoem] = useState<CreatePoemResult | null>(null);

	const form = useForm<CreatePoemType>({
		resolver: zodResolver(createPoemSchema),
		mode: 'onChange',
		defaultValues: {
			excerpt: '',
			status: 'draft',
			visibility: 'public',
			isCommentable: true,
			tags: [],
			toUserIds: [],
			audio: null,
		},
	});

	const { mutateAsync, isPending } = useCreatePoem();

	async function onSubmit(data: CreatePoemType) {
		setGeneralError('');

		try {
			if (applyForbiddenWordsValidation(data, form.setError)) return;
			let createdPoem = persistedPoem;
			if (!createdPoem) {
				// eslint-disable-next-line @typescript-eslint/no-unused-vars
				const { audio, ...rest } = data;
				createdPoem = await mutateAsync(rest as CreatePoemPayload);
				setPersistedPoem(createdPoem);
				options.onPersisted?.(createdPoem, data);
				void eventBus.publish('poemCreated', {
					poemId: createdPoem.id,
					createdAt: new Date().toISOString(),
				});
			}

			try {
				if (options.onCreated) await options.onCreated(createdPoem, data);
			} catch {
				setGeneralError(
					'Your poem was created, but the audio upload failed. Your writing is still here; retry the audio upload or keep the poem without audio.',
				);
				return;
			}

			form.reset();
			setPersistedPoem(null);
			const isPublished = data.status === 'published';
			toaster.create({
				type: 'success',
				title: 'Poem created',
				description: isPublished
					? createdPoem.moderationStatus === 'approved'
						? 'Your poem has been published and approved instantly.'
						: 'Your poem has been created and will be reviewed for moderation.'
					: 'Your poem has been saved as a draft.',
				duration: 6000,
				meta: {
					colorPalette: 'green',
				},
				closable: true,
			});
		} catch (err) {
			handleCreatePoemError(err, form.setError, setGeneralError);
		}
	}

	return {
		handleSubmit: form.handleSubmit,
		reset: form.reset,
		getValues: form.getValues,
		formState: form.formState,
		control: form.control,
		watch: form.watch,
		setValue: form.setValue,
		setError: form.setError,
		clearErrors: form.clearErrors,
		onSubmit,
		isPending,
		hasPersistedPoem: persistedPoem !== null,
		generalError,
	};
}

function useCreatePoem() {
	return useMutation({
		mutationFn: (newPoem: CreatePoemPayload) => poems.createPoem.mutate(newPoem),
	});
}
