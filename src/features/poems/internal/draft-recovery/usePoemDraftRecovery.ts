import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import {
	createRecoveryId,
	hasMeaningfulPoemRecoveryContent,
	listPoemDraftRecoverySnapshots,
	normalizePoemRecoveryFields,
	POEM_DRAFT_RECOVERY_TTL_MS,
	type PoemDraftRecoveryFields,
	type PoemDraftRecoverySnapshot,
	type PoemDraftRecoveryTarget,
	poemDraftRecoveryTargetsEqual,
	removePoemDraftRecoverySnapshot,
	writePoemDraftRecoverySnapshot,
} from './poemDraftRecoveryStorage';

const WRITE_DEBOUNCE_MS = 300;

type RecoveryForm<T extends FieldValues> = Pick<UseFormReturn<T>, 'watch' | 'getValues' | 'reset'>;

type UsePoemDraftRecoveryOptions<T extends FieldValues> = {
	form: RecoveryForm<T>;
	userId: number | null;
	target: PoemDraftRecoveryTarget;
	isDirty: boolean;
	serverUpdatedAt?: string | null;
};

export type PoemDraftRecoveryStatus =
	| 'idle'
	| 'pending'
	| 'local-saved'
	| 'server-saved'
	| 'unavailable';

function asRecoveryFields(value: unknown): PoemDraftRecoveryFields | null {
	return normalizePoemRecoveryFields(value);
}

export function sameRecoveryFields(left: unknown, right: unknown) {
	const normalizedLeft = asRecoveryFields(left);
	const normalizedRight = asRecoveryFields(right);
	return (
		!!normalizedLeft &&
		!!normalizedRight &&
		JSON.stringify(normalizedLeft) === JSON.stringify(normalizedRight)
	);
}

export function usePoemDraftRecovery<T extends FieldValues>({
	form,
	userId,
	target,
	isDirty,
	serverUpdatedAt = null,
}: UsePoemDraftRecoveryOptions<T>) {
	const [candidates, setCandidates] = useState<PoemDraftRecoverySnapshot[]>([]);
	const [storageAvailable, setStorageAvailable] = useState(true);
	const [status, setStatus] = useState<PoemDraftRecoveryStatus>('idle');
	const [recoveredSnapshotId, setRecoveredSnapshotId] = useState<string | null>(null);
	const [accountChanged, setAccountChanged] = useState(false);
	const ownerIdRef = useRef<number | null>(userId);
	const targetRef = useRef(target);
	const latestValuesRef = useRef<unknown>(form.getValues());
	const isDirtyRef = useRef(isDirty);
	const baseServerUpdatedAtRef = useRef<string | null>(serverUpdatedAt);
	const lastPersistedFieldsRef = useRef<PoemDraftRecoveryFields | null>(null);
	const revisionRef = useRef(0);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const recoveredSnapshotIdRef = useRef<string | null>(null);
	const snapshotIdsByTargetRef = useRef(new Map<string, string>());
	const targetKey = useMemo(() => JSON.stringify(target), [target]);
	if (!snapshotIdsByTargetRef.current.has(targetKey)) {
		snapshotIdsByTargetRef.current.set(targetKey, createRecoveryId());
	}
	const effectiveAccountChanged =
		accountChanged || (ownerIdRef.current !== null && ownerIdRef.current !== userId);

	targetRef.current = target;
	latestValuesRef.current = form.getValues();
	isDirtyRef.current = isDirty;
	recoveredSnapshotIdRef.current = recoveredSnapshotId;

	const refreshCandidates = useCallback(() => {
		if (
			!userId ||
			accountChanged ||
			(ownerIdRef.current !== null && ownerIdRef.current !== userId)
		) {
			setCandidates([]);
			return;
		}
		try {
			setCandidates(listPoemDraftRecoverySnapshots(userId, targetRef.current));
			setStorageAvailable(true);
		} catch {
			setStorageAvailable(false);
			setCandidates([]);
		}
	}, [accountChanged, userId]);

	const writeSnapshot = useCallback(() => {
		if (!userId || accountChanged || ownerIdRef.current !== userId) {
			return;
		}
		latestValuesRef.current = form.getValues();
		const fields = asRecoveryFields(latestValuesRef.current);
		if (!fields) {
			setStatus('unavailable');
			return;
		}
		if (!hasMeaningfulPoemRecoveryContent(fields)) {
			setStatus('idle');
			return;
		}
		if (
			lastPersistedFieldsRef.current &&
			JSON.stringify(fields) === JSON.stringify(lastPersistedFieldsRef.current)
		) {
			setStatus('server-saved');
			return;
		}
		const now = new Date();
		revisionRef.current += 1;
		const snapshotId = snapshotIdsByTargetRef.current.get(JSON.stringify(targetRef.current));
		if (!snapshotId) {
			setStatus('unavailable');
			return;
		}
		const snapshot: PoemDraftRecoverySnapshot = {
			formatVersion: 1,
			snapshotId,
			revision: revisionRef.current,
			userId,
			target: targetRef.current,
			values: fields,
			serverUpdatedAt: baseServerUpdatedAtRef.current,
			savedAt: now.toISOString(),
			expiresAt: new Date(now.getTime() + POEM_DRAFT_RECOVERY_TTL_MS).toISOString(),
		};
		try {
			const written = writePoemDraftRecoverySnapshot(snapshot);
			setStorageAvailable(written);
			setStatus(written ? 'local-saved' : 'unavailable');
			if (written) refreshCandidates();
		} catch {
			setStorageAvailable(false);
			setStatus('unavailable');
		}
	}, [accountChanged, form, refreshCandidates, userId]);

	const scheduleWrite = useCallback(() => {
		if (timerRef.current) clearTimeout(timerRef.current);
		setStatus('pending');
		timerRef.current = setTimeout(() => {
			timerRef.current = null;
			writeSnapshot();
		}, WRITE_DEBOUNCE_MS);
	}, [writeSnapshot]);

	const removeCurrentSnapshots = useCallback(() => {
		if (timerRef.current) clearTimeout(timerRef.current);
		timerRef.current = null;
		const ownerId = ownerIdRef.current;
		if (!ownerId) return;
		try {
			const currentSnapshotId = snapshotIdsByTargetRef.current.get(
				JSON.stringify(targetRef.current),
			);
			if (currentSnapshotId) removePoemDraftRecoverySnapshot(ownerId, currentSnapshotId);
			if (recoveredSnapshotIdRef.current) {
				removePoemDraftRecoverySnapshot(ownerId, recoveredSnapshotIdRef.current);
			}
			setRecoveredSnapshotId(null);
			setStatus('idle');
			setCandidates(listPoemDraftRecoverySnapshots(ownerId, targetRef.current));
			setStorageAvailable(true);
		} catch {
			setStorageAvailable(false);
		}
	}, []);

	useEffect(() => {
		if (ownerIdRef.current === null && userId !== null) ownerIdRef.current = userId;
		else if (ownerIdRef.current !== null && ownerIdRef.current !== userId) {
			setAccountChanged(true);
			if (timerRef.current) clearTimeout(timerRef.current);
			timerRef.current = null;
		}
	}, [userId]);

	useEffect(() => {
		if (!isDirtyRef.current && !recoveredSnapshotIdRef.current) {
			baseServerUpdatedAtRef.current = serverUpdatedAt;
		}
	}, [isDirty, recoveredSnapshotId, serverUpdatedAt, targetKey]);

	useEffect(() => {
		refreshCandidates();
	}, [refreshCandidates, targetKey]);

	useEffect(() => {
		if (!userId || accountChanged) return;
		const handleStorage = (event: StorageEvent) => {
			if (event.key?.startsWith(`hello-poetry:poem-draft-recovery:v1:${userId}:`)) {
				refreshCandidates();
			}
		};
		window.addEventListener('storage', handleStorage);
		return () => window.removeEventListener('storage', handleStorage);
	}, [accountChanged, refreshCandidates, userId]);

	useEffect(() => {
		const subscription = form.watch((values, { type }) => {
			latestValuesRef.current = values;
			const fields = asRecoveryFields(values);
			if (
				isDirtyRef.current ||
				(type === 'change' && fields && hasMeaningfulPoemRecoveryContent(fields))
			) {
				scheduleWrite();
			}
		});
		return () => subscription.unsubscribe();
	}, [form, scheduleWrite]);

	useEffect(() => {
		if (!isDirty || accountChanged) {
			if (timerRef.current) clearTimeout(timerRef.current);
			timerRef.current = null;
			return;
		}
		scheduleWrite();
	}, [accountChanged, isDirty, scheduleWrite]);

	useEffect(() => {
		if (!isDirty || !userId || accountChanged) return;
		const flushPendingWrite = () => {
			if (timerRef.current) clearTimeout(timerRef.current);
			timerRef.current = null;
			writeSnapshot();
		};
		const handleVisibilityChange = () => {
			if (document.visibilityState === 'hidden') flushPendingWrite();
		};
		window.addEventListener('pagehide', flushPendingWrite);
		document.addEventListener('visibilitychange', handleVisibilityChange);
		return () => {
			window.removeEventListener('pagehide', flushPendingWrite);
			document.removeEventListener('visibilitychange', handleVisibilityChange);
		};
	}, [accountChanged, isDirty, userId, writeSnapshot]);

	useEffect(
		() => () => {
			if (!timerRef.current) return;
			clearTimeout(timerRef.current);
			timerRef.current = null;
			writeSnapshot();
		},
		[writeSnapshot],
	);

	const restore = useCallback(
		(snapshot: PoemDraftRecoverySnapshot, values: T) => {
			if (!userId || snapshot.userId !== userId) return false;
			if (!poemDraftRecoveryTargetsEqual(snapshot.target, targetRef.current)) return false;
			if (timerRef.current) clearTimeout(timerRef.current);
			timerRef.current = null;
			baseServerUpdatedAtRef.current = snapshot.serverUpdatedAt;
			setRecoveredSnapshotId(snapshot.snapshotId);
			setStatus('local-saved');
			form.reset(values, { keepDefaultValues: true });
			latestValuesRef.current = values;
			return true;
		},
		[form, userId],
	);

	const discard = useCallback(
		(snapshotId: string) => {
			if (!userId) return;
			try {
				removePoemDraftRecoverySnapshot(userId, snapshotId);
				if (recoveredSnapshotIdRef.current === snapshotId) setRecoveredSnapshotId(null);
				setCandidates(listPoemDraftRecoverySnapshots(userId, targetRef.current));
				setStorageAvailable(true);
			} catch {
				setStorageAvailable(false);
			}
		},
		[userId],
	);

	const markSaved = useCallback(
		(savedValues: unknown, updatedAt?: string | null) => {
			const savedFields = asRecoveryFields(savedValues);
			const currentFields = asRecoveryFields(form.getValues());
			if (!savedFields || !currentFields || !sameRecoveryFields(savedFields, currentFields)) return;
			if (timerRef.current) clearTimeout(timerRef.current);
			timerRef.current = null;
			if (updatedAt !== undefined) baseServerUpdatedAtRef.current = updatedAt;
			lastPersistedFieldsRef.current = savedFields;
			removeCurrentSnapshots();
			setStatus('server-saved');
		},
		[form, removeCurrentSnapshots],
	);

	return {
		candidates: effectiveAccountChanged
			? []
			: candidates.filter(
					(snapshot) =>
						snapshot.snapshotId !== snapshotIdsByTargetRef.current.get(targetKey) &&
						snapshot.snapshotId !== recoveredSnapshotId,
				),
		storageAvailable,
		status,
		accountChanged: effectiveAccountChanged,
		recoveryEnabled: userId !== null && !effectiveAccountChanged,
		recoveredSnapshotId,
		serverUpdatedAt,
		restore,
		discard,
		markSaved,
	};
}
