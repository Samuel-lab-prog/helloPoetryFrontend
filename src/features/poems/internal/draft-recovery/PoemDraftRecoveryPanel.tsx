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

function RecoveryCopy({
	snapshot,
	accountChanged,
	canRecover,
	currentServerUpdatedAt,
	onRecover,
	onDiscard,
}: Pick<
	PoemDraftRecoveryPanelProps,
	'accountChanged' | 'canRecover' | 'currentServerUpdatedAt' | 'onRecover' | 'onDiscard'
> & {
	snapshot: PoemDraftRecoverySnapshot;
}) {
	const conflict = isServerVersionConflict(snapshot, currentServerUpdatedAt);
	return (
		<Flex direction='column' gap={1.5} minW={0}>
			<Text textStyle='smaller' color='muted' overflowWrap='anywhere'>
				{snapshot.values.title.trim() ||
					(snapshot.target.kind === 'create' ? 'New poem' : `Poem #${snapshot.target.poemId}`)}
				{' · '}
				{new Date(snapshot.savedAt).toLocaleString(undefined, {
					dateStyle: 'short',
					timeStyle: 'short',
				})}
			</Text>
			{conflict && (
				<Text role='alert' textStyle='smaller' color='orange.200'>
					The server version changed. Recovering only loads this copy into the form.
				</Text>
			)}
			<Flex gap={1} wrap='wrap'>
				<Button
					type='button'
					aria-label='Recover copy'
					size='sm'
					onClick={() => onRecover(snapshot)}
					disabled={accountChanged || !canRecover}
				>
					Recover
				</Button>
				<Button
					type='button'
					aria-label='Discard copy'
					size='sm'
					variant='ghost'
					onClick={() => onDiscard(snapshot.snapshotId)}
					disabled={accountChanged}
				>
					Discard
				</Button>
			</Flex>
		</Flex>
	);
}

export function PoemDraftRecoveryPanel({
	candidates,
	storageAvailable,
	status,
	accountChanged,
	showPrivacyDisclosure = true,
	recoveryEnabled = true,
	canRecover = true,
	currentServerUpdatedAt,
	onRecover,
	onDiscard,
}: PoemDraftRecoveryPanelProps) {
	const detailsId = useId();
	const [detailsOpen, setDetailsOpen] = useState(false);
	const [otherCopiesOpen, setOtherCopiesOpen] = useState(false);
	const otherCopiesId = useId();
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
			<Box>
				{storageFailed ? (
					<Text role='alert' color='orange.200' textStyle='smaller'>
						Could not keep a local copy. Your changes remain here; copy them elsewhere before
						leaving.
					</Text>
				) : status === 'server-saved' ? (
					<Text role='status' color='fg.muted' textStyle='smaller'>
						Saved to the server.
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

			{candidates[0] && (
				<Box
					role='region'
					aria-label='Local draft recovery options'
					borderInlineStartWidth='2px'
					borderColor='accent'
					ps={3}
				>
					<VStack align='stretch' gap={2}>
						<Text textStyle='small' fontWeight='semibold'>
							Local copy available
						</Text>
						<RecoveryCopy
							snapshot={candidates[0]}
							accountChanged={accountChanged}
							canRecover={canRecover}
							currentServerUpdatedAt={currentServerUpdatedAt}
							onRecover={onRecover}
							onDiscard={onDiscard}
						/>
						{candidates.length > 1 && (
							<>
								<Button
									type='button'
									size='xs'
									variant='ghost'
									alignSelf='start'
									aria-expanded={otherCopiesOpen}
									aria-controls={otherCopiesId}
									onClick={() => setOtherCopiesOpen((open) => !open)}
								>
									{otherCopiesOpen
										? 'Hide other copies'
										: `Other copies (${candidates.length - 1})`}
								</Button>
								{otherCopiesOpen && (
									<VStack id={otherCopiesId} align='stretch' gap={3}>
										{candidates.slice(1).map((snapshot) => (
											<RecoveryCopy
												key={snapshot.snapshotId}
												snapshot={snapshot}
												accountChanged={accountChanged}
												canRecover={canRecover}
												currentServerUpdatedAt={currentServerUpdatedAt}
												onRecover={onRecover}
												onDiscard={onDiscard}
											/>
										))}
									</VStack>
								)}
							</>
						)}
					</VStack>
				</Box>
			)}
		</VStack>
	);
}
