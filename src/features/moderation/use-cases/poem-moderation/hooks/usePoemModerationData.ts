import { moderation } from '@Api/moderation/endpoints';
import { moderationKeys } from '@Api/moderation/keys';
import type { ModeratePoemBody } from '@Api/moderation/types';
import { poems } from '@Api/poems/endpoints';
import { toaster } from '@BaseComponents';
import {
	getAccessDeniedMessage,
	getBannedPrivilegeMessage,
	isBannedAccessError,
} from '@features/auth/public';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { AppErrorType } from '@Utils';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const EXIT_ANIMATION_MS = 220;

function getModerationErrorDescription(error: unknown, fallback: string) {
	const appError = error as AppErrorType | undefined;

	if (appError?.statusCode === 401 && isBannedAccessError(appError)) {
		return getBannedPrivilegeMessage('moderate poems');
	}

	if (appError?.statusCode === 403) {
		return getAccessDeniedMessage({
			fallback,
			suspendedAction: 'moderate poems',
		});
	}

	if (error instanceof Error) return error.message;
	return appError?.message ?? 'Try again later.';
}

export function usePoemModerationData(enabled: boolean) {
	const [moderatingPoemIds, setModeratingPoemIds] = useState<Set<number>>(new Set());
	const [removingPoemIds, setRemovingPoemIds] = useState<Set<number>>(new Set());
	const [hiddenPoemIds, setHiddenPoemIds] = useState<Set<number>>(new Set());
	const removalTimersRef = useRef(new Map<number, number>());

	const pendingQuery = useQuery({
		queryKey: moderationKeys.pendingPoems(),
		enabled,
		staleTime: 1000 * 30,
		queryFn: () => moderation.getPendingPoems.query().queryFn(),
	});

	const moderateMutation = useMutation({
		mutationFn: (payload: ModeratePoemBody) => moderation.moderatePoem.mutate(payload),
	});

	const pendingPoems = useMemo(
		() => (pendingQuery.data ?? []).filter((poem) => !hiddenPoemIds.has(poem.id)),
		[pendingQuery.data, hiddenPoemIds],
	);

	const clearRemovalTimer = useCallback((poemId: number) => {
		const timer = removalTimersRef.current.get(poemId);
		if (timer) {
			window.clearTimeout(timer);
			removalTimersRef.current.delete(poemId);
		}
	}, []);

	const restorePoem = useCallback(
		(poemId: number) => {
			clearRemovalTimer(poemId);
			setModeratingPoemIds((prev) => {
				const next = new Set(prev);
				next.delete(poemId);
				return next;
			});
			setRemovingPoemIds((prev) => {
				const next = new Set(prev);
				next.delete(poemId);
				return next;
			});
			setHiddenPoemIds((prev) => {
				const next = new Set(prev);
				next.delete(poemId);
				return next;
			});
		},
		[clearRemovalTimer],
	);

	const scheduleHidePoem = useCallback(
		(poemId: number) => {
			clearRemovalTimer(poemId);
			const timer = window.setTimeout(() => {
				setHiddenPoemIds((prev) => new Set(prev).add(poemId));
				setRemovingPoemIds((prev) => {
					const next = new Set(prev);
					next.delete(poemId);
					return next;
				});
				removalTimersRef.current.delete(poemId);
			}, EXIT_ANIMATION_MS);
			removalTimersRef.current.set(poemId, timer);
		},
		[clearRemovalTimer],
	);

	useEffect(
		() => () => {
			removalTimersRef.current.forEach((timer) => window.clearTimeout(timer));
			removalTimersRef.current.clear();
		},
		[],
	);

	const handleModeration = useCallback(
		async (poemId: number, status: ModeratePoemBody['moderationStatus'], reason?: string) => {
			if (
				moderateMutation.isPending ||
				moderatingPoemIds.has(poemId) ||
				removingPoemIds.has(poemId)
			)
				return;
			setModeratingPoemIds((prev) => new Set(prev).add(poemId));

			try {
				const updatedAt = pendingQuery.data?.find((poem) => poem.id === poemId)?.updatedAt;
				if (!updatedAt) throw new Error('Reload the poem before moderating.');
				await moderateMutation.mutateAsync({
					expectedUpdatedAt: typeof updatedAt === 'string' ? updatedAt : updatedAt.toISOString(),
					poemId: String(poemId),
					moderationStatus: status,
					reason,
				});
				void poems.getPoem.invalidate(String(poemId));
				setModeratingPoemIds((prev) => {
					const next = new Set(prev);
					next.delete(poemId);
					return next;
				});
				setRemovingPoemIds((prev) => new Set(prev).add(poemId));
				scheduleHidePoem(poemId);
			} catch (error) {
				restorePoem(poemId);
				toaster.create({
					type: 'error',
					title: status === 'approved' ? 'Could not approve poem' : 'Could not reject poem',
					description: getModerationErrorDescription(
						error,
						'You do not have permission to moderate poems.',
					),
					closable: true,
				});
			}
		},
		[
			moderateMutation,
			moderatingPoemIds,
			pendingQuery.data,
			removingPoemIds,
			restorePoem,
			scheduleHidePoem,
		],
	);

	return {
		pendingQuery,
		pendingPoems,
		isModerating:
			moderateMutation.isPending || moderatingPoemIds.size > 0 || removingPoemIds.size > 0,
		isModeratingPoem: (poemId: number) =>
			moderatingPoemIds.has(poemId) ||
			removingPoemIds.has(poemId) ||
			(moderateMutation.isPending && moderateMutation.variables?.poemId === String(poemId)),
		isRemovingPoem: (poemId: number) => removingPoemIds.has(poemId),
		handleModeration,
	};
}
