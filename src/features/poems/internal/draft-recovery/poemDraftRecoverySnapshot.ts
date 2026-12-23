import {
	normalizePoemRecoveryFields,
	POEM_DRAFT_RECOVERY_TTL_MS,
	type PoemDraftRecoverySnapshot,
} from './poemDraftRecoveryStorage';

export function sameRecoveryFields(left: unknown, right: unknown) {
	const normalizedLeft = normalizePoemRecoveryFields(left);
	const normalizedRight = normalizePoemRecoveryFields(right);
	return (
		!!normalizedLeft &&
		!!normalizedRight &&
		JSON.stringify(normalizedLeft) === JSON.stringify(normalizedRight)
	);
}

export function createPoemRecoverySnapshot(
	values: Omit<PoemDraftRecoverySnapshot, 'formatVersion' | 'savedAt' | 'expiresAt'>,
	now: Date,
): PoemDraftRecoverySnapshot {
	return {
		formatVersion: 1,
		...values,
		savedAt: now.toISOString(),
		expiresAt: new Date(now.getTime() + POEM_DRAFT_RECOVERY_TTL_MS).toISOString(),
	};
}
