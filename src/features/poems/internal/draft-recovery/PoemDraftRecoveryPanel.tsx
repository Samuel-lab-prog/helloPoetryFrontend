import { Box, Button, Flex, Text, VStack } from '@chakra-ui/react';
import { useId, useState } from 'react';

import type { PoemDraftRecoverySnapshot } from './poemDraftRecoveryStorage';
import type { PoemDraftRecoveryStatus } from './usePoemDraftRecovery';

type PoemDraftRecoveryPanelProps = {
	candidates: PoemDraftRecoverySnapshot[];
	storageAvailable: boolean;
	status: PoemDraftRecoveryStatus;
	accountChanged: boolean;
	showPrivacyDisclosure?: boolean;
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
	showPrivacyDisclosure = true,
	recoveryEnabled = true,
	recoveredSnapshotId,
	canRecover = true,
	currentServerUpdatedAt,
	onRecover,
	onDiscard,
}: PoemDraftRecoveryPanelProps) {
	const detailsId = useId();
	const [detailsOpen, setDetailsOpen] = useState(false);
	const storageFailed = status === 'unavailable' || !storageAvailable;

	return (
		<VStack align='stretch' gap={3}>
			{showPrivacyDisclosure && (
				<>
					<Flex align='center' gap={1} wrap='wrap'>
						<Text textStyle='smaller' color='fg.muted'>
							Temporary local copy
						</Text>
						<Button
							type='button'
							variant='ghost'
							size='xs'
							colorPalette='pink'
							aria-expanded={detailsOpen}
							aria-controls={detailsId}
							onClick={() => setDetailsOpen((open) => !open)}
						>
							{detailsOpen ? 'Show less' : 'Learn more'}
						</Button>
					</Flex>
					{detailsOpen && (
						<Text id={detailsId} role='note' textStyle='smaller' color='fg.muted'>
							While you are signed in, a copy is kept in this browser for up to 14 days. It is not
							saved to the server, is not encrypted, and may be accessible to scripts on this site.
							Logging out does not remove it. Audio files are not included. On a shared device,
							avoid recovering private writing and discard copies you no longer need.
						</Text>
					)}
				</>
			)}
			<Box minH='1.25rem'>
				{storageFailed ? (
					<Text role='alert' color='orange.200' textStyle='smaller'>
						Could not keep a local copy. Your changes remain here; copy them elsewhere before
						leaving.
					</Text>
				) : status === 'local-saved' || status === 'server-saved' ? (
					<Text role='status' color='fg.muted' textStyle='smaller'>
						{status === 'local-saved' && 'Copied here · not saved to the server.'}
						{status === 'server-saved' && 'Saved to the server.'}
					</Text>
				) : null}
			</Box>

			{!recoveryEnabled && !accountChanged && (
				<Text role='status' color='orange.200' textStyle='smaller'>
					Sign in to keep a local copy.
				</Text>
			)}

			{accountChanged && (
				<Text role='status' color='orange.200' textStyle='smaller'>
					Account changed. Recovery is paused; sign back in as the original author to access this
					copy.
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
													The poem changed on the server. Recovering loads this copy into the form;
													it will not replace the server version until you update the poem.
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
