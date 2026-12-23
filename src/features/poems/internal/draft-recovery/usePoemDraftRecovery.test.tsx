// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	listPoemDraftRecoverySnapshots,
	type PoemDraftRecoveryFields,
	type PoemDraftRecoveryTarget,
	writePoemDraftRecoverySnapshot,
} from './poemDraftRecoveryStorage';
import { usePoemDraftRecovery } from './usePoemDraftRecovery';

const defaultFields: PoemDraftRecoveryFields = {
	title: '',
	excerpt: '',
	content: '',
	tags: [],
	status: 'draft',
	visibility: 'public',
	isCommentable: true,
	toUserIds: [],
};

function useRecoveryHarness(
	userId: number | null,
	target: PoemDraftRecoveryTarget = { kind: 'create', localId: 'new-local' },
	serverUpdatedAt: string | null = null,
) {
	const form = useForm<PoemDraftRecoveryFields>({ defaultValues: defaultFields });
	const recovery = usePoemDraftRecovery({
		form,
		userId,
		target,
		isDirty: form.formState.isDirty,
		serverUpdatedAt,
	});
	return { form, recovery };
}

beforeEach(() => {
	window.localStorage.clear();
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	window.localStorage.clear();
});

describe('usePoemDraftRecovery', () => {
	it('does not save unchanged server values when the form is initialized', async () => {
		const { result } = renderHook(() => useRecoveryHarness(10, { kind: 'poem', poemId: 10 }));
		act(() => result.current.form.reset({ ...defaultFields, title: 'Existing poem' }));
		await act(() => vi.advanceTimersByTimeAsync(300));

		expect(listPoemDraftRecoverySnapshots(10)).toEqual([]);
	});

	it('does not offer recovery for empty fields or metadata-only edits', async () => {
		const { result } = renderHook(() => useRecoveryHarness(11));
		act(() => result.current.form.setValue('visibility', 'private', { shouldDirty: true }));
		await act(() => vi.advanceTimersByTimeAsync(300));

		expect(listPoemDraftRecoverySnapshots(11)).toEqual([]);
		expect(result.current.recovery.candidates).toEqual([]);
		expect(result.current.recovery.status).toBe('idle');
	});

	it('debounces rapid changes and persists the latest form values', async () => {
		const { result } = renderHook(() => useRecoveryHarness(12));

		act(() => {
			result.current.form.setValue('content', 'First', { shouldDirty: true });
			result.current.form.setValue('content', 'Latest poem text', { shouldDirty: true });
		});
		await act(() => vi.advanceTimersByTimeAsync(300));

		const snapshots = listPoemDraftRecoverySnapshots(12, { kind: 'create', localId: 'new-local' });
		expect(snapshots).toHaveLength(1);
		expect(snapshots[0]?.values.content).toBe('Latest poem text');
	});

	it('flushes synchronously on pagehide before the debounce expires', () => {
		const { result } = renderHook(() => useRecoveryHarness(13));
		act(() => result.current.form.setValue('content', 'Keep this text', { shouldDirty: true }));

		act(() => window.dispatchEvent(new Event('pagehide')));

		expect(listPoemDraftRecoverySnapshots(13)[0]?.values.content).toBe('Keep this text');
	});

	it('flushes pending meaningful edits when the editor unmounts before the debounce expires', () => {
		const { result, unmount } = renderHook(() => useRecoveryHarness(31));
		act(() =>
			result.current.form.setValue('content', 'Saved before leaving the editor', {
				shouldDirty: true,
			}),
		);

		unmount();

		expect(listPoemDraftRecoverySnapshots(31)[0]?.values.content).toBe(
			'Saved before leaving the editor',
		);
	});

	it('offers a stored snapshot after a fresh mount without replacing the new form automatically', () => {
		const firstMount = renderHook(() =>
			useRecoveryHarness(23, { kind: 'create', localId: 'first-mount' }),
		);
		act(() =>
			firstMount.result.current.form.setValue('content', 'Recovered after reload', {
				shouldDirty: true,
			}),
		);
		act(() => window.dispatchEvent(new Event('pagehide')));
		firstMount.unmount();

		const reloadedForm = renderHook(() => useRecoveryHarness(23));
		expect(reloadedForm.result.current.recovery.candidates).toHaveLength(1);
		expect(reloadedForm.result.current.form.getValues('content')).toBe('');
	});

	it('does not auto-apply a candidate and keeps the form dirty after explicit recovery', () => {
		const savedAt = new Date().toISOString();
		const expiresAt = new Date(Date.now() + 60_000).toISOString();
		writePoemDraftRecoverySnapshot({
			formatVersion: 1,
			snapshotId: 'recover-me',
			revision: 1,
			userId: 14,
			target: { kind: 'create', localId: 'old-tab' },
			values: { ...defaultFields, title: 'Recovered', content: 'Saved locally' },
			serverUpdatedAt: null,
			savedAt,
			expiresAt,
		});
		const { result } = renderHook(() => useRecoveryHarness(14));

		expect(result.current.recovery.candidates).toHaveLength(1);
		expect(result.current.form.getValues('content')).toBe('');
		act(() =>
			result.current.recovery.restore(result.current.recovery.candidates[0]!, {
				...result.current.recovery.candidates[0]!.values,
			}),
		);
		expect(result.current.form.formState.isDirty).toBe(true);
		expect(result.current.form.getValues('content')).toBe('Saved locally');
	});

	it('clears snapshots only after matching content is confirmed saved', async () => {
		const { result } = renderHook(() => useRecoveryHarness(15));
		act(() => result.current.form.setValue('content', 'Saved server-side', { shouldDirty: true }));
		await act(() => vi.advanceTimersByTimeAsync(300));
		expect(listPoemDraftRecoverySnapshots(15)).toHaveLength(1);

		act(() => result.current.recovery.markSaved({ ...defaultFields, content: 'Different' }));
		expect(listPoemDraftRecoverySnapshots(15)).toHaveLength(1);
		act(() =>
			result.current.recovery.markSaved({ ...defaultFields, content: 'Saved server-side' }),
		);
		expect(listPoemDraftRecoverySnapshots(15)).toHaveLength(0);
	});

	it('does not remove a newer recovery copy when an older save response arrives late', async () => {
		const { result } = renderHook(() => useRecoveryHarness(24));
		act(() =>
			result.current.form.setValue('content', 'Older submitted content', { shouldDirty: true }),
		);
		await act(() => vi.advanceTimersByTimeAsync(300));
		act(() =>
			result.current.form.setValue('content', 'Newer unsaved content', { shouldDirty: true }),
		);
		await act(() => vi.advanceTimersByTimeAsync(300));

		act(() =>
			result.current.recovery.markSaved({ ...defaultFields, content: 'Older submitted content' }),
		);

		const snapshots = listPoemDraftRecoverySnapshots(24);
		expect(snapshots).toHaveLength(1);
		expect(snapshots[0]?.values.content).toBe('Newer unsaved content');
	});

	it('keeps separate copies from concurrent editor instances', () => {
		const first = renderHook(() => useRecoveryHarness(16, { kind: 'poem', poemId: 45 }));
		const second = renderHook(() => useRecoveryHarness(16, { kind: 'poem', poemId: 45 }));
		act(() => {
			first.result.current.form.setValue('content', 'First tab', { shouldDirty: true });
			second.result.current.form.setValue('content', 'Second tab', { shouldDirty: true });
		});
		act(() => window.dispatchEvent(new Event('pagehide')));

		expect(listPoemDraftRecoverySnapshots(16, { kind: 'poem', poemId: 45 })).toHaveLength(2);
	});

	it('reports unavailable storage without throwing from the form', () => {
		const storageDescriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');
		Object.defineProperty(window, 'localStorage', {
			configurable: true,
			get: () => {
				throw new DOMException('Storage disabled', 'SecurityError');
			},
		});
		try {
			const { result } = renderHook(() => useRecoveryHarness(17));
			act(() =>
				result.current.form.setValue('content', 'Still in the form', { shouldDirty: true }),
			);
			expect(result.current.form.formState.isDirty).toBe(true);
			act(() => window.dispatchEvent(new Event('pagehide')));

			expect(result.current.recovery.storageAvailable).toBe(false);
			expect(result.current.form.getValues('content')).toBe('Still in the form');
		} finally {
			if (storageDescriptor) Object.defineProperty(window, 'localStorage', storageDescriptor);
		}
	});

	it('stops writing under a different account after an account switch', async () => {
		const { result, rerender } = renderHook(({ userId }) => useRecoveryHarness(userId), {
			initialProps: { userId: 18 as number | null },
		});
		act(() =>
			result.current.form.setValue('content', 'Private to first account', { shouldDirty: true }),
		);
		rerender({ userId: 19 });
		await act(() => vi.advanceTimersByTimeAsync(300));

		expect(result.current.recovery.accountChanged).toBe(true);
		expect(listPoemDraftRecoverySnapshots(19)).toHaveLength(0);
	});

	it('keeps the copy after logout but hides it until the original user signs in again', () => {
		const firstSession = renderHook(({ userId }) => useRecoveryHarness(userId), {
			initialProps: { userId: 21 as number | null },
		});
		act(() =>
			firstSession.result.current.form.setValue('content', 'Private text', { shouldDirty: true }),
		);
		act(() => window.dispatchEvent(new Event('pagehide')));
		expect(firstSession.result.current.recovery.candidates).toHaveLength(0);

		firstSession.rerender({ userId: null });
		expect(firstSession.result.current.recovery.candidates).toHaveLength(0);
		expect(listPoemDraftRecoverySnapshots(21)).toHaveLength(1);
		firstSession.unmount();

		const nextUserSession = renderHook(() => useRecoveryHarness(22));
		expect(nextUserSession.result.current.recovery.candidates).toHaveLength(0);
		nextUserSession.unmount();
		const returningUserSession = renderHook(() => useRecoveryHarness(21));
		expect(returningUserSession.result.current.recovery.candidates).toHaveLength(1);
	});

	it('stores the server version known when a draft snapshot is written', async () => {
		const version = '2026-10-20T10:00:00.000Z';
		const { result } = renderHook(() =>
			useRecoveryHarness(20, { kind: 'poem', poemId: 50 }, version),
		);
		await act(async () => {
			result.current.form.setValue('content', 'Local edit', { shouldDirty: true });
			await Promise.resolve();
		});
		act(() => window.dispatchEvent(new Event('pagehide')));

		expect(result.current.recovery.status).toBe('local-saved');
		expect(listPoemDraftRecoverySnapshots(20)).toHaveLength(1);
		expect(
			listPoemDraftRecoverySnapshots(20, { kind: 'poem', poemId: 50 })[0]?.serverUpdatedAt,
		).toBe(version);
	});
});
