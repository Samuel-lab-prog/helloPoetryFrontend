import { type RefObject, useEffect } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import {
	hasMeaningfulPoemRecoveryContent,
	normalizePoemRecoveryFields,
} from './poemDraftRecoveryStorage';

type LifecycleOptions<T extends FieldValues> = {
	form: Pick<UseFormReturn<T>, 'watch' | 'getValues' | 'reset'>;
	userId: number | null;
	accountChanged: boolean;
	setAccountChanged: (value: boolean) => void;
	isDirty: boolean;
	recoveredSnapshotId: string | null;
	serverUpdatedAt: string | null;
	targetKey: string;
	ownerIdRef: RefObject<number | null>;
	latestValuesRef: RefObject<unknown>;
	isDirtyRef: RefObject<boolean>;
	baseServerUpdatedAtRef: RefObject<string | null>;
	recoveredSnapshotIdRef: RefObject<string | null>;
	timerRef: RefObject<ReturnType<typeof setTimeout> | null>;
	refreshCandidates: () => void;
	scheduleWrite: () => void;
	writeSnapshot: () => void;
};

export function usePoemDraftRecoveryLifecycle<T extends FieldValues>({
	form,
	userId,
	accountChanged,
	setAccountChanged,
	isDirty,
	recoveredSnapshotId,
	serverUpdatedAt,
	targetKey,
	ownerIdRef,
	latestValuesRef,
	isDirtyRef,
	baseServerUpdatedAtRef,
	recoveredSnapshotIdRef,
	timerRef,
	refreshCandidates,
	scheduleWrite,
	writeSnapshot,
}: LifecycleOptions<T>) {
	useEffect(() => {
		if (ownerIdRef.current === null && userId !== null) ownerIdRef.current = userId;
		else if (ownerIdRef.current !== null && ownerIdRef.current !== userId) {
			setAccountChanged(true);
			if (timerRef.current) clearTimeout(timerRef.current);
			timerRef.current = null;
		}
	}, [ownerIdRef, setAccountChanged, timerRef, userId]);

	useEffect(() => {
		if (!isDirtyRef.current && !recoveredSnapshotIdRef.current) {
			baseServerUpdatedAtRef.current = serverUpdatedAt;
		}
	}, [
		baseServerUpdatedAtRef,
		isDirty,
		isDirtyRef,
		recoveredSnapshotId,
		recoveredSnapshotIdRef,
		serverUpdatedAt,
		targetKey,
	]);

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
			const fields = normalizePoemRecoveryFields(values);
			if (
				isDirtyRef.current ||
				(type === 'change' && fields && hasMeaningfulPoemRecoveryContent(fields))
			) {
				scheduleWrite();
			}
		});
		return () => subscription.unsubscribe();
	}, [form, isDirtyRef, latestValuesRef, scheduleWrite]);

	useEffect(() => {
		if (!isDirty || accountChanged) {
			if (timerRef.current) clearTimeout(timerRef.current);
			timerRef.current = null;
			return;
		}
		scheduleWrite();
	}, [accountChanged, isDirty, scheduleWrite, timerRef]);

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
	}, [accountChanged, isDirty, timerRef, userId, writeSnapshot]);

	useEffect(
		() => () => {
			if (!timerRef.current) return;
			clearTimeout(timerRef.current);
			timerRef.current = null;
			writeSnapshot();
		},
		[timerRef, writeSnapshot],
	);
}
