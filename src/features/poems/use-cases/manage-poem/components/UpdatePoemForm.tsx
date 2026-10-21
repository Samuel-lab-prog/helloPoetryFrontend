import { FormField, SelectField, Surface, TagsField } from '@BaseComponents';
import { Button, Flex, Text } from '@chakra-ui/react';
import { useAuthClientStore } from '@features/auth/public/stores/useAuthClientStore';
import { useUnsavedChangesPrompt } from '@root/core/utils/useUnsavedChangesPrompt';
import { useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';

import { PoemDraftRecoveryPanel } from '../../../internal/draft-recovery/PoemDraftRecoveryPanel';
import type { PoemDraftRecoverySnapshot } from '../../../internal/draft-recovery/poemDraftRecoveryStorage';
import { usePoemDraftRecovery } from '../../../internal/draft-recovery/usePoemDraftRecovery';
import { PoemCombobox } from '../../../public/components/PoemCombobox';
import { useMyPoems } from '../../../public/hooks/useGetMyPoems';
import { POEM_TAG_MAX_LENGTH, POEM_TAGS_MAX_AMOUNT } from '../../create-poem/components/constants';
import { usePoem } from '../../poem/hooks/usePoem';
import { useUpdatePoemForm } from '../hooks/update-poem-form';
import type { UpdatePoemType } from '../schemas/managePoemSchemas';

function canEditPoemFromAdminPanel(
	poem?: {
		status: string;
		moderationStatus?: string | null;
	} | null,
	role?: string,
) {
	if (!poem) return false;
	if (poem.moderationStatus === 'removed') return false;
	const isPrivilegedModerator = role === 'moderator' || role === 'admin';
	if (isPrivilegedModerator) {
		return poem.status === 'published' && poem.moderationStatus === 'rejected';
	}
	if (poem.status === 'published' && poem.moderationStatus !== 'rejected') return false;
	return true;
}

export function UpdatePoemForm() {
	const { poems: myPoems } = useMyPoems();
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
	const requesterRole = useAuthClientStore((state) => state.authClient?.role);
	const userId = useAuthClientStore((state) => state.authClient?.id ?? null);

	const poemId = watch('id');
	const { poem, isLoading } = usePoem(poemId);
	const [searchParams] = useSearchParams();
	const initialPoemId = Number(searchParams.get('poemId') ?? '');
	const editablePoems = useMemo(
		() => myPoems.filter((item) => canEditPoemFromAdminPanel(item, requesterRole)),
		[myPoems, requesterRole],
	);
	const isEditablePoem = canEditPoemFromAdminPanel(poem, requesterRole);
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
	useUnsavedChangesPrompt(isDirty, isPending);
	const formDisabled = isLoading || isPending || !poemId || !isEditablePoem;

	useEffect(() => {
		if (!initialPoemId || Number.isNaN(initialPoemId)) return;
		if (poemId) return;
		setValue('id', initialPoemId, { shouldValidate: true });
	}, [initialPoemId, poemId, setValue]);

	useEffect(() => {
		if (!poem || !isEditablePoem) return;
		reset({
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
				recoveredSnapshotId={recovery.recoveredSnapshotId}
				canRecover={!!poem && isEditablePoem}
				currentServerUpdatedAt={serverUpdatedAt}
				onRecover={(snapshot: PoemDraftRecoverySnapshot) =>
					recovery.restore(snapshot, {
						id: poemId,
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

			{poem && !isEditablePoem && (
				<Surface variant='soft' p={4}>
					<Text textStyle='smaller' color='pink.100'>
						{requesterRole === 'moderator' || requesterRole === 'admin'
							? 'This poem cannot be edited from the moderation panel. Only published rejected poems can be updated here.'
							: 'This poem cannot be edited from the admin panel anymore. Only drafts and rejected poems can be updated here.'}
					</Text>
				</Surface>
			)}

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
		</Flex>
	);
}
