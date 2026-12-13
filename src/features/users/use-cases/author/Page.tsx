import { AsyncState, ErrorStateCard } from '@BaseComponents';
import { Box, Flex, Text } from '@chakra-ui/react';
import { getBannedPrivilegeMessage, isBannedAccessError } from '@features/auth/public';
import { useAuthClientStore } from '@features/auth/public/stores/useAuthClientStore';
import {
	useCancelFriendRequest,
	useFriendRequestActions,
	useSendFriendRequest,
	useUserBlocking,
} from '@features/interactions/public';
import { useEffect } from 'react';
import { useParams } from 'react-router-dom';

import { AuthorPoemsSection } from './components/AuthorPoemsSection';
import { AuthorProfileCard } from './components/AuthorProfileCard';
import { LoadingAuthorProfileSkeleton } from './components/skeletons/LoadingAuthorProfileSkeleton';
import {
	canManageAuthorFriendship,
	canSendFriendRequest,
	getRelationStatus,
} from './components/utils';
import { useAuthorProfile } from './hooks/useAuthorProfile';

export function AuthorPage() {
	const { id } = useParams<{ id: string }>();
	const authorId = Number(id);
	const isValidAuthorId = Number.isInteger(authorId) && authorId > 0;
	const authClientId = useAuthClientStore((state) => state.authClient?.id ?? -1);
	const authClientStatus = useAuthClientStore((state) => state.authClient?.status ?? 'active');

	const {
		author,
		isLoading: isAuthorLoading,
		isError: isAuthorError,
		error: authorError,
	} = useAuthorProfile(authorId);
	const { sendFriendRequest, isSending, errorMessage, reset } = useSendFriendRequest();
	const {
		acceptRequest,
		isAccepting,
		rejectRequest,
		isRejecting,
		errorMessage: rejectErrorMessage,
	} = useFriendRequestActions();
	const {
		cancelFriendRequest,
		isCancelling,
		errorMessage: cancelErrorMessage,
	} = useCancelFriendRequest();
	const {
		blockUser,
		unblockUser,
		isBlockingUser,
		errorMessage: blockErrorMessage,
	} = useUserBlocking();

	useEffect(() => reset(), [authorId, reset]);

	const isAuthenticated = authClientId > 0;
	const isSelf = !!author && author.id === authClientId;
	const canManageFriendship = canManageAuthorFriendship(author);
	const hasOutgoingRequest = canManageFriendship && !!author?.isFriendRequester;
	const hasIncomingRequest = canManageFriendship && !!author?.hasIncomingFriendRequest;

	const canSendRequest = canSendFriendRequest({
		author,
		flags: {
			isAuthenticated,
			isSelf,
			hasOutgoingRequest,
			hasIncomingRequest,
		},
	});

	const relationStatus = getRelationStatus(author, {
		isAuthenticated,
		isSelf,
		hasOutgoingRequest,
		hasIncomingRequest,
	});

	const isActionBusy = isSending || isCancelling || isRejecting || isAccepting;

	const action = author
		? {
				label: canSendRequest
					? 'Send friend request'
					: hasOutgoingRequest
						? 'Cancel request'
						: hasIncomingRequest
							? 'Accept request'
							: null,
				secondaryLabel: hasIncomingRequest ? 'Reject request' : null,
				onClick: isActionBusy
					? undefined
					: canSendRequest
						? () => sendFriendRequest(author.id)
						: hasOutgoingRequest
							? () => cancelFriendRequest(author.id)
							: hasIncomingRequest
								? () => acceptRequest(author.id)
								: undefined,
				secondaryOnClick:
					isActionBusy || !hasIncomingRequest ? undefined : () => rejectRequest(author.id),
				isLoading: isActionBusy ? isSending || isCancelling || isRejecting || isAccepting : false,
				disabled: isActionBusy || (!canSendRequest && !hasOutgoingRequest && !hasIncomingRequest),
			}
		: null;

	const actionErrorMessage = errorMessage || rejectErrorMessage || cancelErrorMessage;
	const isBannedAuthorError = isBannedAccessError(authorError);
	const isAuthorUnavailable = isAuthorError || isBannedAuthorError;

	return (
		<Flex as='main' layerStyle='mainPadded' direction='column' align='center' gap={6}>
			<Box w='full' maxW='2xl'>
				{!isValidAuthorId ? (
					<Text textStyle='body'>Invalid author.</Text>
				) : (
					<AsyncState
						isLoading={isAuthorLoading}
						isError={isAuthorUnavailable}
						isEmpty={!author}
						loadingElement={LoadingAuthorProfileSkeleton}
						errorElement={
							<ErrorStateCard
								eyebrow='AUTHOR UNAVAILABLE'
								title={
									isBannedAuthorError
										? 'Author profiles are unavailable for this account'
										: 'We could not load this author right now.'
								}
								description={
									isBannedAuthorError
										? getBannedPrivilegeMessage('view profiles')
										: 'Please try again in a moment, or refresh the page to reconnect.'
								}
								actionLabel={isBannedAuthorError ? undefined : 'Refresh author'}
								onAction={isBannedAuthorError ? undefined : () => window.location.reload()}
							/>
						}
						emptyElement={<Text textStyle='body'>Author not found.</Text>}
					>
						{author && (
							<AuthorProfileCard
								author={author}
								relationStatus={relationStatus}
								action={action}
								errorMessage={actionErrorMessage || blockErrorMessage}
								canBlock={isAuthenticated && !isSelf && authClientStatus === 'active'}
								isBlocking={isBlockingUser(author.id)}
								onBlock={() => void blockUser(author.id)}
								onUnblock={() => void unblockUser(author.id)}
							/>
						)}
					</AsyncState>
				)}
			</Box>

			{isValidAuthorId && !isAuthorUnavailable && (
				<Box w='full' maxW='2xl'>
					<AuthorPoemsSection
						poems={author?.poems ?? []}
						isLoading={isAuthorLoading}
						isError={isAuthorError}
					/>
				</Box>
			)}
		</Flex>
	);
}
