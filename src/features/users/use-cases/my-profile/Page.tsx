import { auth } from '@Api/auth/endpoints';
import { AsyncState, ErrorStateCard } from '@BaseComponents';
import { Box, Button, Flex, Heading, Text } from '@chakra-ui/react';
import { getBannedPrivilegeMessage, isBannedAccessError } from '@features/auth/public';
import { useAuthClientStore } from '@features/auth/public/stores/useAuthClientStore';
import { useFriendRequestActions, useUserBlocking } from '@features/interactions/public';
import { useMyPoems } from '@features/poems/public/hooks/useGetMyPoems';
import { usePoemCollections } from '@features/poems/public/hooks/useManagePoemCollections';
import { useSavedPoems } from '@features/poems/public/hooks/useManageSavedPoems';
import { useMyFriendRequests } from '@features/users/public/hooks/useMyFriendRequests';
import { eventBus } from '@root/core/events/eventBus';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { BlockedUsersSection } from '../../public/components/my-profile/BlockedUsersSection';
import { CollectionsSection } from '../../public/components/my-profile/CollectionsSection';
import { FriendRequestsSection } from '../../public/components/my-profile/FriendRequestsSection';
import { MyPoemsSection } from '../../public/components/my-profile/MyPoemsSection';
import { prioritizeRecentDrafts } from '../../public/components/my-profile/myPoemsUtils';
import { ProfileAccessGate } from '../../public/components/my-profile/ProfileAccessGate';
import { ProfileOverviewSection } from '../../public/components/my-profile/ProfileOverviewSection';
import { SavedPoemsSection } from '../../public/components/my-profile/SavedPoemsSection';
import { useMyProfile } from '../../public/hooks/useMyProfile';
import { LoadingMyProfileSkeleton } from './components/skeletons/LoadingMyProfileSkeleton';
import { useUpdateMyProfile } from './hooks/useUpdateMyProfile';

export function MyProfilePage() {
	const navigate = useNavigate();
	const clearAuthClient = useAuthClientStore((state) => state.clearAuthClient);
	const [isLoggingOut, setIsLoggingOut] = useState(false);
	const [logoutError, setLogoutError] = useState(false);

	const { profile, isLoading, isError, error: profileError, isMissingClient } = useMyProfile();
	const { updateMyProfile, isUpdatingProfile, updateProfileError, conflictField } =
		useUpdateMyProfile();
	const {
		requests: friendRequests,
		isLoading: isFriendRequestsLoading,
		isError: isFriendRequestsError,
		error: friendRequestsError,
	} = useMyFriendRequests(!isMissingClient);
	const {
		acceptRequest,
		rejectRequest,
		isAcceptingRequester,
		isRejectingRequester,
		isRemovingRequester,
		isHiddenRequester,
		errorMessage,
	} = useFriendRequestActions();
	const { unblockUser, isBlockingUser, errorMessage: blockErrorMessage } = useUserBlocking();
	const {
		poems: myPoems,
		isLoading: isLoadingMyPoems,
		isError: isMyPoemsError,
		error: myPoemsError,
	} = useMyPoems(!isMissingClient);
	const {
		savedPoems,
		isLoadingSavedPoems,
		unsavePoem,
		isSavingPoem,
		saveError,
		updatingSavedPoemId,
	} = useSavedPoems(!isMissingClient);
	const {
		collections,
		isLoadingCollections,
		createCollection,
		deleteCollection,
		addPoemToCollection,
		removePoemFromCollection,
		isCreatingCollection,
		isDeletingCollection,
		isAddingCollectionItem,
		isRemovingCollectionItem,
		collectionsError,
	} = usePoemCollections(!isMissingClient);
	const visibleFriendRequests = {
		...friendRequests,
		received: friendRequests.received.filter((request) => !isHiddenRequester(request.requesterId)),
	};
	const isBannedProfileError = isBannedAccessError(profileError);
	const friendRequestsErrorMessage = isBannedAccessError(friendRequestsError)
		? getBannedPrivilegeMessage('view friend requests')
		: undefined;
	const myPoemsErrorMessage = isBannedAccessError(myPoemsError)
		? getBannedPrivilegeMessage('view your poems')
		: undefined;
	const isProfileUnavailable = isError || isBannedProfileError;
	const recentProfilePoems = prioritizeRecentDrafts(myPoems, 3);
	const draftCount = myPoems.filter((poem) => poem.status === 'draft').length;

	if (isMissingClient) {
		return <ProfileAccessGate />;
	}

	function handleLogout() {
		if (isLoggingOut) return;
		setIsLoggingOut(true);
		setLogoutError(false);
		void (async () => {
			try {
				await auth.logout.mutate(undefined);
				const authClient = useAuthClientStore.getState().authClient;
				clearAuthClient();
				await eventBus.publish('userLoggedOut', {
					userId: authClient?.id ?? null,
					reason: 'manual',
					loggedOutAt: new Date().toISOString(),
				});
				navigate('/login', { replace: true });
			} catch {
				setLogoutError(true);
				setIsLoggingOut(false);
			}
		})();
	}

	return (
		<Flex
			as='main'
			layerStyle='mainPadded'
			direction='column'
			align='center'
			w='full'
			maxW='2xl'
			mx='auto'
		>
			<Box as='section' w='full'>
				<Heading as='h1' srOnly>
					My Profile
				</Heading>
				<Flex justify='flex-end' mb={5}>
					<Button
						size='sm'
						variant='solidPink'
						loading={isLoggingOut}
						aria-label='Sign out'
						onClick={handleLogout}
					>
						<LogOut size={16} />
					</Button>
				</Flex>
				{logoutError && (
					<Text role='alert' color='red.600' textStyle='small' mb={4}>
						We could not end your session. Check your connection and try again.
					</Text>
				)}

				<AsyncState
					isLoading={isLoading}
					isError={isProfileUnavailable}
					isEmpty={!profile}
					loadingElement={LoadingMyProfileSkeleton}
					errorElement={
						<ErrorStateCard
							eyebrow='PROFILE UNAVAILABLE'
							title={
								isBannedProfileError
									? 'Profile access is unavailable for this account'
									: 'We could not load your profile right now.'
							}
							description={
								isBannedProfileError
									? getBannedPrivilegeMessage('view profiles')
									: 'Your information is safe. Please try again in a moment, or refresh the page to reconnect.'
							}
							actionLabel={isBannedProfileError ? undefined : 'Refresh profile'}
							onAction={isBannedProfileError ? undefined : () => window.location.reload()}
						/>
					}
					emptyElement={<Text textStyle='body'>Profile not found.</Text>}
				>
					{profile && (
						<Flex direction='column' gap={6}>
							{profile.status === 'active' && profile.blockedUsersIds.length > 0 && (
								<BlockedUsersSection
									blockedUserIds={profile.blockedUsersIds}
									isUnblocking={isBlockingUser}
									onUnblock={(userId) => void unblockUser(userId)}
									errorMessage={blockErrorMessage}
								/>
							)}
							<Box
								animationName='slide-from-bottom, fade-in'
								animationDuration='320ms'
								animationTimingFunction='ease-out'
								animationFillMode='backwards'
								animationDelay='30ms'
							>
								<ProfileOverviewSection
									profile={profile}
									isUpdatingProfile={isUpdatingProfile}
									updateProfileError={updateProfileError}
									conflictField={conflictField}
									onUpdateProfile={async (input) => {
										await updateMyProfile(input);
									}}
								/>
							</Box>

							<Box
								animationName='slide-from-bottom, fade-in'
								animationDuration='320ms'
								animationTimingFunction='ease-out'
								animationFillMode='backwards'
								animationDelay='60ms'
							>
								<FriendRequestsSection
									friendRequests={{
										...visibleFriendRequests,
										received: visibleFriendRequests.received.slice(0, 3),
									}}
									totalFriendRequestsCount={visibleFriendRequests.received.length}
									viewAllHref='/my-profile/friend-requests'
									isFriendRequestsLoading={isFriendRequestsLoading}
									isFriendRequestsError={isFriendRequestsError}
									friendRequestsErrorMessage={friendRequestsErrorMessage}
									isAccepting={isAcceptingRequester}
									isRejecting={isRejectingRequester}
									isRemovingRequester={isRemovingRequester}
									errorMessage={errorMessage}
									onAcceptRequest={(requesterId) => {
										void acceptRequest(requesterId);
									}}
									onRejectRequest={(requesterId) => {
										void rejectRequest(requesterId);
									}}
								/>
							</Box>

							<Box
								animationName='slide-from-bottom, fade-in'
								animationDuration='320ms'
								animationTimingFunction='ease-out'
								animationFillMode='backwards'
								animationDelay='90ms'
							>
								<MyPoemsSection
									myPoems={recentProfilePoems}
									totalPoemsCount={myPoems.length}
									viewAllHref='/my-profile/poems'
									draftsCount={draftCount}
									draftsHref='/my-profile/poems?status=draft'
									isLoadingMyPoems={isLoadingMyPoems}
									isMyPoemsError={isMyPoemsError}
									myPoemsErrorMessage={myPoemsErrorMessage}
									onOpenPoem={(slug, id) => navigate(`/poems/${slug}/${id}`)}
									onUpdatePoem={(id) => navigate(`/admin?mode=update&poemId=${id}`)}
									onDeletePoem={(id) => navigate(`/admin?mode=delete&poemId=${id}`)}
								/>
							</Box>

							<Box
								animationName='slide-from-bottom, fade-in'
								animationDuration='320ms'
								animationTimingFunction='ease-out'
								animationFillMode='backwards'
								animationDelay='120ms'
							>
								<CollectionsSection
									profile={profile}
									collections={collections.slice(0, 3)}
									totalCollectionsCount={collections.length}
									viewAllHref='/my-profile/collections'
									showManagementControls={false}
									showCreateCollectionForm={false}
									showPoems={false}
									showAddPoemForm={false}
									myPoems={myPoems}
									savedPoems={savedPoems}
									isLoadingCollections={isLoadingCollections}
									isCreatingCollection={isCreatingCollection}
									isDeletingCollection={isDeletingCollection}
									isAddingCollectionItem={isAddingCollectionItem}
									isRemovingCollectionItem={isRemovingCollectionItem}
									collectionsError={collectionsError}
									onCreateCollection={createCollection}
									onDeleteCollection={deleteCollection}
									onAddPoemToCollection={addPoemToCollection}
									onRemovePoemFromCollection={removePoemFromCollection}
								/>
							</Box>

							<Box
								animationName='slide-from-bottom, fade-in'
								animationDuration='320ms'
								animationTimingFunction='ease-out'
								animationFillMode='backwards'
								animationDelay='150ms'
							>
								<SavedPoemsSection
									savedPoems={savedPoems.slice(0, 3)}
									totalSavedPoemsCount={savedPoems.length}
									viewAllHref='/my-profile/saved-poems'
									isLoadingSavedPoems={isLoadingSavedPoems}
									isSavingPoem={isSavingPoem}
									saveError={saveError}
									onUnsavePoem={unsavePoem}
									updatingSavedPoemId={updatingSavedPoemId}
								/>
							</Box>
						</Flex>
					)}
				</AsyncState>
			</Box>
		</Flex>
	);
}
