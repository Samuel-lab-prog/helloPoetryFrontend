import { FormField, SelectField, Surface, TagsField } from '@BaseComponents';
import { Button, Flex, Text } from '@chakra-ui/react';
import { useAuthClientStore } from '@features/auth/public/stores/useAuthClientStore';
import { useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';

import { PoemDraftRecoveryPanel } from '../../../internal/draft-recovery/PoemDraftRecoveryPanel';
import type { PoemDraftRecoverySnapshot } from '../../../internal/draft-recovery/poemDraftRecoveryStorage';
import { usePoemDraftRecovery } from '../../../internal/draft-recovery/usePoemDraftRecovery';
import {
	POEM_TAG_MAX_LENGTH,
	POEM_TAGS_MAX_AMOUNT,
} from '../../../internal/forms/poemFormConstants';
import type { UpdatePoemType } from '../../../internal/forms/poemFormSchemas';
import { usePoem } from '../../../internal/hooks/usePoem';
import { PoemCombobox } from '../../../public/components/PoemCombobox';
import { useMyPoems } from '../../../public/hooks/useGetMyPoems';
import { canUpdatePoem } from '../../../public/utils/canUpdatePoem';
import { useUpdatePoemForm } from '../hooks/update-poem-form';

export function UpdatePoemForm() {
	const { poems: myPoems, isLoading: loadingPoems, isError: poemsError } = useMyPoems();
	const loadedPoemId = useRef<number | null>(null);
	const recoveryActions = useRef<{
		markSaved: (values: unknown, updatedAt?: string | null) => void;
	} | null>(null);

	const {
		control,
		handleSubmit,
		watch,
		reset,
		setValue,
		getValues,
		formState: { errors, isValid, isDirty },
		onSubmit,
		isPending,
		generalError,
	} = useUpdatePoemForm({
		onSaved: (values, updatedAt) => recoveryActions.current?.markSaved(values, updatedAt),
	});
	const userId = useAuthClientStore((state) => state.authClient?.id ?? null);

	const poemId = watch('id');
	const { poem, isLoading, isError, refetch } = usePoem(poemId);
	const [searchParams] = useSearchParams();
	const initialPoemId = Number(searchParams.get('poemId') ?? '');
	const editablePoems = useMemo(() => myPoems.filter(canUpdatePoem), [myPoems]);
	const isEditablePoem = Boolean(poem && poem.author.id === userId && canUpdatePoem(poem));
	const recoveryForm = useMemo(() => ({ watch, getValues, reset }), [watch, getValues, reset]);
	const serverUpdatedAt = poem?.updatedAt ? new Date(poem.updatedAt).toISOString() : null;
	const recovery = usePoemDraftRecovery({
		form: recoveryForm,
		userId,
		target: { kind: 'poem', poemId },
		isDirty,
		serverUpdatedAt,
	});
	recoveryActions.current = recovery;
	const formDisabled = isLoading || isPending || !poemId || !isEditablePoem;

	useEffect(() => {
		if (!initialPoemId || Number.isNaN(initialPoemId)) return;
		if (poemId) return;
		setValue('id', initialPoemId, { shouldValidate: true });
	}, [initialPoemId, poemId, setValue]);

	useEffect(() => {
		if (!poem || !isEditablePoem || loadedPoemId.current === poem.id) return;
		loadedPoemId.current = poem.id;
		reset({
			expectedUpdatedAt: new Date(poem.updatedAt).toISOString(),
			id: poem.id,
			title: poem.title,
			excerpt: poem.excerpt ?? undefined,
			content: poem.content,
			status: poem.status,
			visibility: poem.visibility,
			isCommentable: poem.isCommentable,
			tags: poem.tags?.flatMap((tag) => tag.name),
		});
	}, [isEditablePoem, poem, reset]);

	return (
		<Flex as='form' w='full' direction='column' gap={4} onSubmit={handleSubmit(onSubmit)}>
			<PoemDraftRecoveryPanel
				candidates={recovery.candidates}
				storageAvailable={recovery.storageAvailable}
				status={recovery.status}
				accountChanged={recovery.accountChanged}
				recoveryEnabled={recovery.recoveryEnabled}
				canRecover={!!poem && isEditablePoem}
				currentServerUpdatedAt={serverUpdatedAt}
				onRecover={(snapshot: PoemDraftRecoverySnapshot) =>
					recovery.restore(snapshot, {
						id: poemId,
						expectedUpdatedAt: snapshot.serverUpdatedAt ?? '',
						...snapshot.values,
					} as UpdatePoemType)
				}
				onDiscard={recovery.discard}
			/>
			{generalError && (
				<Text textStyle='smaller' color='red.400'>
					{generalError}
				</Text>
			)}

			<PoemCombobox name='id' control={control} poems={editablePoems} />

			{loadingPoems && <Text role='status'>Loading your poems…</Text>}
			{poemsError && <Text role='alert'>Could not load your poems. Please try again.</Text>}
			{!loadingPoems && !poemsError && editablePoems.length === 0 && (
				<Text color='muted'>No editable poems yet. Drafts and rejected poems appear here.</Text>
			)}
			{isLoading && <Text role='status'>Loading poem…</Text>}
			{isError && <Text role='alert'>Could not load this poem. Select another or try again.</Text>}
			{poem && !isEditablePoem && (
				<Surface variant='soft' p={4}>
					<Text textStyle='smaller' color='pink.100'>
						Only your drafts and rejected poems can be edited here.
					</Text>
				</Surface>
			)}
			{poem && isEditablePoem && (
				<>
					{poem.moderationStatus === 'rejected' && (
						<Text role='note' color='muted'>
							Rejection reason: {poem.rejectionReason?.trim() || 'No reason provided.'}
						</Text>
					)}
					<Button
						type='button'
						size='sm'
						variant='ghost'
						alignSelf='start'
						onClick={async () => {
							if (
								isDirty &&
								!window.confirm('Discard your current changes and reload the latest version?')
							)
								return;
							const result = await refetch();
							const latest = result.data;
							if (!latest || latest.author.id !== userId || !canUpdatePoem(latest)) return;
							reset({
								id: latest.id,
								expectedUpdatedAt: new Date(latest.updatedAt).toISOString(),
								title: latest.title,
								excerpt: latest.excerpt ?? undefined,
								content: latest.content,
								status: latest.status,
								visibility: latest.visibility,
								isCommentable: latest.isCommentable,
								tags: latest.tags.map((tag) => tag.name),
							});
						}}
					>
						Reload latest version
					</Button>

					<FormField
						label='Title'
						control={control}
						name='title'
						error={errors.title}
						required
						disabled={formDisabled}
					/>

					<SelectField
						label='Status'
						name='status'
						control={control}
						options={[
							{ value: 'draft', label: 'Draft' },
							{ value: 'published', label: 'Published' },
						]}
						error={errors.status}
						required
						disabled={formDisabled}
					/>

					<SelectField
						label='Visibility'
						name='visibility'
						control={control}
						options={[
							{ value: 'public', label: 'Public' },
							{ value: 'friends', label: 'Friends' },
							{ value: 'private', label: 'Private' },
							{ value: 'unlisted', label: 'Unlisted' },
						]}
						error={errors.visibility}
						required
						disabled={formDisabled}
					/>

					<SelectField
						label='Comments'
						name='isCommentable'
						control={control}
						options={[
							{ value: 'true', label: 'Allowed' },
							{ value: 'false', label: 'Disabled' },
						]}
						transformValue={(value) => value === 'true'}
						error={errors.isCommentable}
						required
						disabled={formDisabled}
					/>

					<FormField
						label='Summary'
						as='textarea'
						rows={3}
						control={control}
						name='excerpt'
						error={errors.excerpt}
						required
						disabled={formDisabled}
					/>

					<FormField
						label='Content (Markdown)'
						as='textarea'
						rows={12}
						control={control}
						name='content'
						error={errors.content}
						required
						disabled={formDisabled}
					/>

					<TagsField
						label='Tags'
						control={control}
						name='tags'
						error={errors.tags}
						disabled={formDisabled}
						maxTags={POEM_TAGS_MAX_AMOUNT}
						maxTagLength={POEM_TAG_MAX_LENGTH}
						placeholder='Add your tags'
					/>

					<Button
						type='submit'
						size='sm'
						variant='solidPink'
						colorPalette='gray'
						disabled={!isValid || isPending || formDisabled}
						loading={isPending}
						w={{ base: 'full', md: 'fit-content' }}
						alignSelf={{ base: 'stretch', md: 'flex-end' }}
						mt={2}
						px={6}
					>
						Update Poem
					</Button>
				</>
			)}
		</Flex>
	);
}
