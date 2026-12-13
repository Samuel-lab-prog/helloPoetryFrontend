// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';

import {
	createRecoveryId,
	listPoemDraftRecoverySnapshots,
	normalizePoemRecoveryFields,
	POEM_DRAFT_RECOVERY_MAX_SNAPSHOT_BYTES,
	POEM_DRAFT_RECOVERY_MAX_SNAPSHOTS,
	POEM_DRAFT_RECOVERY_TTL_MS,
	type PoemDraftRecoverySnapshot,
	removePoemDraftRecoverySnapshot,
	writePoemDraftRecoverySnapshot,
} from './poemDraftRecoveryStorage';

function makeSnapshot(
	userId: number,
	overrides: Partial<PoemDraftRecoverySnapshot> = {},
): PoemDraftRecoverySnapshot {
	const now = new Date();
	return {
		formatVersion: 1,
		snapshotId: createRecoveryId(),
		revision: 1,
		userId,
		target: { kind: 'create', localId: createRecoveryId() },
		values: {
			title: 'A local draft',
			excerpt: 'Summary',
			content: 'Poem content',
			tags: ['poetry'],
			status: 'draft',
			visibility: 'private',
			isCommentable: true,
			toUserIds: [],
		},
		serverUpdatedAt: null,
		savedAt: now.toISOString(),
		expiresAt: new Date(now.getTime() + POEM_DRAFT_RECOVERY_TTL_MS).toISOString(),
		...overrides,
	};
}

afterEach(() => {
	window.localStorage.clear();
});

describe('poem draft recovery storage', () => {
	it('rejects default-only snapshots and removes legacy empty copies', () => {
		const empty = makeSnapshot(31, { values: normalizePoemRecoveryFields({})! });
		const key = `hello-poetry:poem-draft-recovery:v1:31:${empty.snapshotId}`;
		window.localStorage.setItem(key, JSON.stringify(empty));

		expect(writePoemDraftRecoverySnapshot(empty)).toBe(false);
		expect(listPoemDraftRecoverySnapshots(31)).toEqual([]);
		expect(window.localStorage.getItem(key)).toBeNull();
	});

	it('isolates snapshots by user and poem and supports different editor instances', () => {
		const first = makeSnapshot(1, {
			target: { kind: 'poem', poemId: 42 },
			values: { ...makeSnapshot(1).values, content: 'Tab one' },
		});
		const second = makeSnapshot(1, {
			target: { kind: 'poem', poemId: 42 },
			values: { ...makeSnapshot(1).values, content: 'Tab two' },
		});
		const otherUser = makeSnapshot(2, { target: { kind: 'poem', poemId: 42 } });
		const otherPoem = makeSnapshot(1, { target: { kind: 'poem', poemId: 43 } });

		for (const snapshot of [first, second, otherUser, otherPoem]) {
			expect(writePoemDraftRecoverySnapshot(snapshot)).toBe(true);
		}

		expect(listPoemDraftRecoverySnapshots(1, { kind: 'poem', poemId: 42 })).toHaveLength(2);
		expect(listPoemDraftRecoverySnapshots(2, { kind: 'poem', poemId: 42 })).toHaveLength(1);
		expect(listPoemDraftRecoverySnapshots(1, { kind: 'poem', poemId: 43 })).toHaveLength(1);
	});

	it('does not let an older revision overwrite a newer snapshot from the same editor', () => {
		const snapshot = makeSnapshot(1);
		const newer = { ...snapshot, revision: 2, values: { ...snapshot.values, content: 'Newer' } };
		const older = { ...snapshot, revision: 1, values: { ...snapshot.values, content: 'Older' } };

		writePoemDraftRecoverySnapshot(newer);
		writePoemDraftRecoverySnapshot(older);

		expect(listPoemDraftRecoverySnapshots(1)[0]?.values.content).toBe('Newer');
	});

	it('removes expired and incompatible snapshots instead of offering them for recovery', () => {
		const expired = makeSnapshot(1, {
			snapshotId: 'expired',
			expiresAt: new Date(Date.now() - 1).toISOString(),
		});
		window.localStorage.setItem(
			'hello-poetry:poem-draft-recovery:v1:1:expired',
			JSON.stringify(expired),
		);
		const incompatible = { ...makeSnapshot(1), snapshotId: 'old-format', formatVersion: 2 };
		window.localStorage.setItem(
			'hello-poetry:poem-draft-recovery:v1:1:old-format',
			JSON.stringify(incompatible),
		);
		window.localStorage.setItem('hello-poetry:poem-draft-recovery:v1:1:broken', '{bad json');

		expect(listPoemDraftRecoverySnapshots(1)).toEqual([]);
		expect(window.localStorage.getItem('hello-poetry:poem-draft-recovery:v1:1:expired')).toBeNull();
		expect(
			window.localStorage.getItem('hello-poetry:poem-draft-recovery:v1:1:old-format'),
		).toBeNull();
		expect(window.localStorage.getItem('hello-poetry:poem-draft-recovery:v1:1:broken')).toBeNull();
	});

	it('removes oversized snapshots found in storage', () => {
		const oversized = makeSnapshot(6, {
			snapshotId: 'oversized-in-storage',
			values: {
				...makeSnapshot(6).values,
				content: 'x'.repeat(POEM_DRAFT_RECOVERY_MAX_SNAPSHOT_BYTES),
			},
		});
		const key = `hello-poetry:poem-draft-recovery:v1:6:${oversized.snapshotId}`;
		window.localStorage.setItem(key, JSON.stringify(oversized));

		expect(listPoemDraftRecoverySnapshots(6)).toEqual([]);
		expect(window.localStorage.getItem(key)).toBeNull();
	});

	it('keeps the newest configured number of snapshots for one user', () => {
		const snapshots = Array.from({ length: POEM_DRAFT_RECOVERY_MAX_SNAPSHOTS + 3 }, (_, index) => {
			const savedAt = new Date(Date.now() - (20 - index) * 1000);
			return makeSnapshot(7, {
				snapshotId: `snapshot-${index}`,
				savedAt: savedAt.toISOString(),
				expiresAt: new Date(savedAt.getTime() + POEM_DRAFT_RECOVERY_TTL_MS).toISOString(),
			});
		});

		for (const snapshot of snapshots) writePoemDraftRecoverySnapshot(snapshot);

		const stored = listPoemDraftRecoverySnapshots(7);
		expect(stored).toHaveLength(POEM_DRAFT_RECOVERY_MAX_SNAPSHOTS);
		expect(stored[0]?.snapshotId).toBe(`snapshot-${snapshots.length - 1}`);
	});

	it('rejects snapshots over the size cap', () => {
		const oversized = makeSnapshot(4, {
			values: {
				...makeSnapshot(4).values,
				content: 'x'.repeat(POEM_DRAFT_RECOVERY_MAX_SNAPSHOT_BYTES),
			},
		});

		expect(writePoemDraftRecoverySnapshot(oversized)).toBe(false);
		expect(listPoemDraftRecoverySnapshots(4)).toEqual([]);
	});

	it('stores only allowlisted serializable fields, excluding files and credentials', () => {
		const fields = normalizePoemRecoveryFields({
			...makeSnapshot(8).values,
			audio: new File(['audio'], 'reading.mp3', { type: 'audio/mpeg' }),
			jwt: 'must-not-be-stored',
			cookie: 'must-not-be-stored',
		});
		const snapshot = makeSnapshot(8, { values: fields! });

		writePoemDraftRecoverySnapshot(snapshot);
		const raw = window.localStorage.getItem(
			`hello-poetry:poem-draft-recovery:v1:8:${snapshot.snapshotId}`,
		);

		expect(raw).not.toContain('reading.mp3');
		expect(raw).not.toContain('must-not-be-stored');
		expect(raw).not.toContain('audio');
	});

	it('removes only the requested snapshot', () => {
		const first = makeSnapshot(9);
		const second = makeSnapshot(9);
		writePoemDraftRecoverySnapshot(first);
		writePoemDraftRecoverySnapshot(second);

		removePoemDraftRecoverySnapshot(9, first.snapshotId);

		expect(listPoemDraftRecoverySnapshots(9).map(({ snapshotId }) => snapshotId)).toEqual([
			second.snapshotId,
		]);
	});
});
