import { Box, Button, Flex, Text, VStack } from '@chakra-ui/react';

import type { PoemDraftRecoverySnapshot } from './poemDraftRecoveryStorage';
import type { PoemDraftRecoveryStatus } from './usePoemDraftRecovery';

type PoemDraftRecoveryPanelProps = {
	candidates: PoemDraftRecoverySnapshot[];
	storageAvailable: boolean;
	status: PoemDraftRecoveryStatus;
	accountChanged: boolean;
	recoveryEnabled?: boolean;
	recoveredSnapshotId: string | null;
	canRecover?: boolean;
	currentServerUpdatedAt?: string | null;
	onRecover: (snapshot: PoemDraftRecoverySnapshot) => void;
	onDiscard: (snapshotId: string) => void;
};

function isServerVersionConflict(
	snapshot: PoemDraftRecoverySnapshot,
	currentServerUpdatedAt?: string | null,
) {
	if (snapshot.target.kind !== 'poem' || !currentServerUpdatedAt) return false;
	if (!snapshot.serverUpdatedAt) return true;
	return Date.parse(snapshot.serverUpdatedAt) !== Date.parse(currentServerUpdatedAt);
}

export function PoemDraftRecoveryPanel({
	candidates,
	storageAvailable,
	status,
	accountChanged,
	recoveryEnabled = true,
	recoveredSnapshotId,
	canRecover = true,
	currentServerUpdatedAt,
	onRecover,
	onDiscard,
}: PoemDraftRecoveryPanelProps) {
	return (
		<VStack align='stretch' gap={3}>
			<Box role='note' borderWidth='1px' borderColor='pink.800' borderRadius='md' p={3}>
				<Text textStyle='smaller' color='pink.100'>
					When you edit while signed in, a temporary recovery copy is stored in this browser, not on
					the Hello Poetry server. It is associated with your account and expires after 14 days.
					Logging out does not erase it. Browser storage is not encrypted or isolated from scripts
					running on this site. Audio files are not included and must be selected again after
					recovery. Avoid recovering private writing on a shared device.
				</Text>
			</Box>
			{status !== 'idle' && (
				<Text
					role='status'
					color={status === 'unavailable' ? 'orange.200' : 'pink.100'}
					textStyle='smaller'
				>
					{status === 'pending' && 'Unsaved changes. Preparing a local recovery copy…'}
					{status === 'local-saved' &&
						'Local recovery copy saved in this browser. This is not a server save.'}
					{status === 'server-saved' && 'Your current text is saved on the server.'}
					{status === 'unavailable' &&
						'Local recovery could not save this copy. Your server version has not changed.'}
				</Text>
			)}

			{!recoveryEnabled && !accountChanged && (
				<Text role='status' color='orange.200' textStyle='smaller'>
					Local recovery is not active until you sign in.
				</Text>
			)}

			{!storageAvailable && (
				<Text role='status' color='orange.200' textStyle='smaller'>
					Local recovery is unavailable for this copy, possibly due to browser storage restrictions
					or the snapshot size limit. Keep a separate copy of your writing; this page cannot promise
					recovery after interruption.
				</Text>
			)}

			{accountChanged && (
				<Text role='status' color='orange.200' textStyle='smaller'>
					The signed-in account changed. Recovery is paused to prevent this writing from being
					associated with another account. Sign back in as the original author to recover it.
				</Text>
			)}

			{candidates.length > 0 && (
				<Box
					role='region'
					aria-label='Local draft recovery options'
					borderWidth='1px'
					borderRadius='md'
					p={4}
				>
					<VStack align='stretch' gap={3}>
						<Text fontWeight='semibold'>A local recovery copy is available</Text>
						{candidates.map((snapshot) => {
							const conflict = isServerVersionConflict(snapshot, currentServerUpdatedAt);
							const alreadyRecovered = recoveredSnapshotId === snapshot.snapshotId;
							return (
								<Box key={snapshot.snapshotId} borderTopWidth='1px' pt={3}>
									<Flex
										justify='space-between'
										align={{ base: 'stretch', sm: 'center' }}
										gap={3}
										wrap='wrap'
									>
										<Box>
											<Text textStyle='small'>
												{snapshot.target.kind === 'create'
													? 'New poem'
													: `Poem #${snapshot.target.poemId}`}{' '}
												· copy from {new Date(snapshot.savedAt).toLocaleString()}
											</Text>
											{conflict && (
												<Text role='alert' textStyle='smaller' color='orange.200' mt={1}>
													The server version changed after this copy was made. Choose explicitly;
													recovering will place the local text in the form, and the server remains
													unchanged until you save manually.
												</Text>
											)}
											{alreadyRecovered && (
												<Text role='status' textStyle='smaller' color='green.200' mt={1}>
													This copy is loaded in the form. It is still unsaved on the server.
												</Text>
											)}
										</Box>
										<Flex gap={2}>
											<Button
												type='button'
												size='sm'
												onClick={() => onRecover(snapshot)}
												disabled={alreadyRecovered || accountChanged || !canRecover}
											>
												Recover copy
											</Button>
											<Button
												type='button'
												size='sm'
												variant='outline'
												onClick={() => onDiscard(snapshot.snapshotId)}
												disabled={accountChanged || alreadyRecovered}
											>
												Discard copy
											</Button>
										</Flex>
									</Flex>
								</Box>
							);
						})}
					</VStack>
				</Box>
			)}
		</VStack>
	);
}
