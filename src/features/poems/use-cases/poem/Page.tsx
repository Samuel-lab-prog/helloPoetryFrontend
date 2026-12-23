import { AsyncState, ErrorStateCard, MarkdownRenderer } from '@BaseComponents';
import { Box, Button, Flex, Icon, Link } from '@chakra-ui/react';
import { isBannedAccessError, useAuthClientStore } from '@features/auth/public';
import { ModerationActionsMenu } from '@features/moderation/public';
import { PoemAudioPlayer } from '@features/poems/public/components/PoemAudioPlayer';
import { canUpdatePoem } from '@features/poems/public/utils/canUpdatePoem';
import { scrollFocusedControlIntoView } from '@root/core/utils/scrollFocusedControlIntoView';
import { ArrowLeftIcon } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';

import { LoadingPoemSkeleton } from '../../internal/components/LoadingPoemSkeleton';
import { PoemHeader } from '../../internal/components/PoemHeader';
import { usePoem } from '../../internal/hooks/usePoem';
import { getPoemErrorInfo } from '../../internal/utils/getPoemErrorInfo';
import { CommentsSection } from './components/CommentsSection';
import { PoemActions } from './components/PoemActions';
import { PoemAuthorCard } from './components/PoemAuthorCard';
import { usePoemPageInteractions } from './hooks/usePoemPageInteractions';

function parsePoemId(rawId: string | undefined) {
	if (!rawId) return -1;
	const parsed = Number(rawId);
	if (!Number.isFinite(parsed) || parsed <= 0) return -1;
	return parsed;
}

export function PoemPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const poemId = useMemo(() => parsePoemId(id), [id]);
	const authClientId = useAuthClientStore((state) => state.authClient?.id ?? -1);
	const authClientStatus = useAuthClientStore((state) => state.authClient?.status);
	const isAuthenticated = authClientId > 0;
	const isSuspended = authClientStatus === 'suspended';
	const isBanned = authClientStatus === 'banned';
	const isPoemIdValid = poemId > 0;

	const { poem, isError, isLoading, error: poemError } = usePoem(poemId);
	const isRejectedPoem = poem?.moderationStatus === 'rejected';
	const isPendingPoem = poem?.moderationStatus === 'pending';
	const isRemovedPoem = poem?.moderationStatus === 'removed';
	const isInteractionBlocked = isRejectedPoem || isPendingPoem || isRemovedPoem;
	const canEditRejectedPoem = Boolean(
		poem && authClientId === poem.author.id && canUpdatePoem(poem),
	);
	const isBannedPoemError = isBannedAccessError(poemError);
	const poemErrorInfo = getPoemErrorInfo(poemError);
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
	} = usePoemPageInteractions({
		poemId,
		poem,
		authClientId,
		isBanned,
		isSuspended,
		isInteractionBlocked,
	});
	const poemHeaderPoem = useMemo(
		() =>
			poem
				? {
						title: poem.title,
						excerpt: poem.excerpt,
						tags: poem.tags,
						moderationStatus: poem.moderationStatus,
						rejectionReason: poem.rejectionReason,
					}
				: null,
		[poem],
	);
	const moderationPoemTarget = useMemo(
		() =>
			poem
				? {
						id: poem.id,
						updatedAt: poem.updatedAt,
						title: poem.title,
						status: poem.status,
						moderationStatus: poem.moderationStatus,
						author: {
							id: poem.author.id,
							name: poem.author.name,
							nickname: poem.author.nickname,
							avatarUrl: poem.author.avatarUrl,
						},
					}
				: undefined,
		[poem],
	);
	const immersiveUrl = useMemo(() => {
		if (!poem) return '';
		return poem.slug ? `/poems/${poem.slug}/${poem.id}/immersive` : `/poems/${poem.id}/immersive`;
	}, [poem]);
	const editPoemUrl = useMemo(() => {
		if (!poem) return '';
		return `/admin?mode=update&poemId=${poem.id}`;
	}, [poem]);

	const handleBack = useCallback(() => {
		if (window.history.length > 1) {
			navigate(-1);
			return;
		}
		navigate('/');
	}, [navigate]);

	if (!isPoemIdValid) {
		return (
			<Flex as='main' layerStyle='mainPadded' direction='column' align='center'>
				<Box as='section' maxW='4xl' w='full'>
					<Box textStyle='small'>Invalid poem ID.</Box>
				</Box>
			</Flex>
		);
	}

	return (
		<Flex
			as='main'
			layerStyle='mainPadded'
			direction='column'
			align='center'
			onFocusCapture={(event) => scrollFocusedControlIntoView(event.target)}
		>
			<Box as='section' maxW='2xl' w='full'>
				<AsyncState
					isLoading={isLoading}
					isError={!!isError || isBannedPoemError}
					isEmpty={!poem}
					emptyElement={<Box textStyle='body'>Poem not found</Box>}
					errorElement={
						<ErrorStateCard
							eyebrow={poemErrorInfo.eyebrow}
							title={poemErrorInfo.title}
							description={poemErrorInfo.description}
							actionLabel={isBannedPoemError ? undefined : 'Refresh poem'}
							onAction={isBannedPoemError ? undefined : () => window.location.reload()}
						/>
					}
					loadingElement={<LoadingPoemSkeleton variant='default' />}
				>
					{poem && poemHeaderPoem && (
						<>
							<Box px={{ base: 4, md: 8 }} pt={{ base: 4, md: 7 }} pb={2} mb={2}>
								<Flex align='start' justify='space-between' gap={3}>
									<Box minW={0} flex='1'>
										<PoemHeader
											poem={poemHeaderPoem}
											editHref={editPoemUrl}
											showEditPrompt={canEditRejectedPoem}
										/>
									</Box>
									<ModerationActionsMenu
										poem={moderationPoemTarget}
										size={{ base: 'xs', md: 'sm' }}
										variant='ghost'
									/>
								</Flex>
								<PoemAuthorCard embedded author={poem.author} />
							</Box>

							<Box
								as='article'
								mt={3}
								px={{ base: 4, md: 8 }}
								py={{ base: 4, md: 6 }}
								whiteSpace='pre-wrap'
								wordBreak='break-word'
								textStyle='poem'
								overflowX='hidden'
								css={{
									'& pre, & table': {
										maxWidth: '100%',
										overflowX: 'auto',
									},
								}}
							>
								<Box w='full' maxW='2xl' mx='auto'>
									{poem.audioUrl && (
										<Box mb={4} w='full' display='flex' justifyContent='center'>
											<PoemAudioPlayer src={poem.audioUrl} />
										</Box>
									)}
									<Box textAlign='left'>
										<MarkdownRenderer
											content={poem.content}
											componentsOverride={{
												p: ({ children }) => (
													<Box as='p' textStyle='poem' my={5}>
														{children}
													</Box>
												),
											}}
										/>
									</Box>
									{(!isInteractionBlocked || immersiveUrl) && (
										<Flex
											as='section'
											role='group'
											aria-label='Poem actions and reading options'
											justify='center'
											align='center'
											wrap='wrap'
											gap={2}
											mt={7}
										>
											{!isInteractionBlocked && (
												<PoemActions
													authClientId={authClientId}
													isAuthor={authClientId === poem.author.id}
													likedPoem={likedPoem}
													isSaved={isSaved}
													isUpdatingLike={isUpdatingLike}
													isSavingPoem={updatingSavedPoemId === poemId}
													onToggleLike={handleTogglePoemLike}
													onToggleSave={handleToggleSavePoem}
												/>
											)}
											{immersiveUrl && (
												<Button asChild variant='ghostPink' size='sm'>
													<NavLink to={immersiveUrl}>Open immersive reading</NavLink>
												</Button>
											)}
										</Flex>
									)}
								</Box>
							</Box>

							{!isInteractionBlocked && (
								<CommentsSection
									poemIsCommentable={poem.isCommentable}
									isAuthenticated={isAuthenticated}
									commentRestrictionMessage={commentRestrictionMessage}
									commentInput={commentInput}
									commentError={commentInputError}
									authClientId={authClientId}
									comments={comments}
									isLoadingComments={isLoadingComments}
									isCommentsError={isCommentsError}
									commentsError={commentsError}
									isCreatingComment={isCreatingComment}
									isDeletingComment={isDeletingComment}
									poemId={poemId}
									authScope={authScope}
									likeComment={likeComment}
									unlikeComment={unlikeComment}
									updatingLikeCommentIds={updatingLikeCommentIds}
									hasMoreComments={hasMoreComments}
									isLoadingMoreComments={isLoadingMoreComments}
									onLoadMoreComments={loadMoreComments}
									onCommentInputChange={handleCommentInputChange}
									onPublishComment={handlePublishComment}
									createComment={createComment}
									deleteComment={deleteComment}
									fetchReplies={fetchReplies}
									prefetchReplies={prefetchReplies}
								/>
							)}
						</>
					)}
				</AsyncState>

				<Box mt={8} w='full' justifyContent='center' display='flex'>
					<Link
						px={3}
						py={2}
						color='muted'
						borderRadius='md'
						transition='color 160ms ease, background-color 160ms ease'
						onClick={handleBack}
						_hover={{
							color: 'pink.200',
							bg: 'elevated',
						}}
					>
						<>
							<Icon as={ArrowLeftIcon} /> Back
						</>
					</Link>
				</Box>
			</Box>
		</Flex>
	);
}
