export const POEM_DRAFT_RECOVERY_FORMAT_VERSION = 1;
export const POEM_DRAFT_RECOVERY_TTL_MS = 14 * 24 * 60 * 60 * 1000;
export const POEM_DRAFT_RECOVERY_MAX_SNAPSHOTS = 10;
export const POEM_DRAFT_RECOVERY_MAX_SNAPSHOT_BYTES = 128 * 1024;

const STORAGE_PREFIX = 'hello-poetry:poem-draft-recovery:v1:';

export type PoemDraftRecoveryFields = {
	title: string;
	excerpt: string;
	content: string;
	tags: string[];
	status: 'draft' | 'published';
	visibility: 'public' | 'friends' | 'private' | 'unlisted';
	isCommentable: boolean;
	toUserIds: number[];
};

export type PoemDraftRecoveryTarget =
	| { kind: 'create'; localId: string }
	| { kind: 'poem'; poemId: number };

export type PoemDraftRecoverySnapshot = {
	formatVersion: typeof POEM_DRAFT_RECOVERY_FORMAT_VERSION;
	snapshotId: string;
	revision: number;
	userId: number;
	target: PoemDraftRecoveryTarget;
	values: PoemDraftRecoveryFields;
	serverUpdatedAt: string | null;
	savedAt: string;
	expiresAt: string;
};

export function createRecoveryId(): string {
	if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
		return crypto.randomUUID();
	}
	return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random()
		.toString(36)
		.slice(2)}`;
}

export function normalizePoemRecoveryFields(value: unknown): PoemDraftRecoveryFields | null {
	if (!value || typeof value !== 'object') return null;
	const fields = value as Partial<PoemDraftRecoveryFields>;
	const title = fields.title ?? '';
	const excerpt = fields.excerpt ?? '';
	const content = fields.content ?? '';
	const tags = fields.tags ?? [];
	const status = fields.status ?? 'draft';
	const visibility = fields.visibility ?? 'public';
	const isCommentable = fields.isCommentable ?? true;
	const toUserIds = fields.toUserIds ?? [];
	if (
		typeof title !== 'string' ||
		typeof excerpt !== 'string' ||
		typeof content !== 'string' ||
		!Array.isArray(tags) ||
		!tags.every((tag) => typeof tag === 'string') ||
		(status !== 'draft' && status !== 'published') ||
		(visibility !== 'public' &&
			visibility !== 'friends' &&
			visibility !== 'private' &&
			visibility !== 'unlisted') ||
		typeof isCommentable !== 'boolean' ||
		!Array.isArray(toUserIds) ||
		!toUserIds.every((id) => Number.isSafeInteger(id) && id > 0)
	) {
		return null;
	}
	return {
		title,
		excerpt,
		content,
		tags: [...tags],
		status,
		visibility,
		isCommentable,
		toUserIds: [...toUserIds],
	};
}

export function hasMeaningfulPoemRecoveryContent(fields: PoemDraftRecoveryFields): boolean {
	return (
		fields.title.trim().length > 0 ||
		fields.excerpt.trim().length > 0 ||
		fields.content.trim().length > 0 ||
		fields.tags.some((tag) => tag.trim().length > 0) ||
		fields.toUserIds.length > 0
	);
}

function sanitizeSnapshot(value: unknown): PoemDraftRecoverySnapshot | null {
	if (!value || typeof value !== 'object') return null;
	const snapshot = value as Partial<PoemDraftRecoverySnapshot>;
	const fields = normalizePoemRecoveryFields(snapshot.values);
	const target = snapshot.target;
	const validTarget =
		!!target &&
		((target.kind === 'create' &&
			typeof target.localId === 'string' &&
			target.localId.length > 0) ||
			(target.kind === 'poem' && Number.isSafeInteger(target.poemId) && target.poemId > 0));
	const valid =
		snapshot.formatVersion === POEM_DRAFT_RECOVERY_FORMAT_VERSION &&
		typeof snapshot.snapshotId === 'string' &&
		Number.isSafeInteger(snapshot.revision) &&
		(snapshot.revision ?? 0) > 0 &&
		Number.isSafeInteger(snapshot.userId) &&
		(snapshot.userId ?? 0) > 0 &&
		validTarget &&
		fields !== null &&
		hasMeaningfulPoemRecoveryContent(fields) &&
		(snapshot.serverUpdatedAt === null ||
			(typeof snapshot.serverUpdatedAt === 'string' &&
				Number.isFinite(Date.parse(snapshot.serverUpdatedAt)))) &&
		typeof snapshot.savedAt === 'string' &&
		Number.isFinite(Date.parse(snapshot.savedAt)) &&
		typeof snapshot.expiresAt === 'string' &&
		Number.isFinite(Date.parse(snapshot.expiresAt));
	if (!valid || !fields || !target) return null;
	return {
		formatVersion: POEM_DRAFT_RECOVERY_FORMAT_VERSION,
		snapshotId: snapshot.snapshotId!,
		revision: snapshot.revision!,
		userId: snapshot.userId!,
		target:
			target.kind === 'create'
				? { kind: 'create', localId: target.localId }
				: { kind: 'poem', poemId: target.poemId },
		values: fields,
		serverUpdatedAt: snapshot.serverUpdatedAt!,
		savedAt: snapshot.savedAt!,
		expiresAt: snapshot.expiresAt!,
	};
}

function isSnapshot(value: unknown): value is PoemDraftRecoverySnapshot {
	return sanitizeSnapshot(value) !== null;
}

function storageKey(userId: number, snapshotId: string) {
	return `${STORAGE_PREFIX}${userId}:${snapshotId}`;
}

function userPrefix(userId: number) {
	return `${STORAGE_PREFIX}${userId}:`;
}

function targetMatches(left: PoemDraftRecoveryTarget, right: PoemDraftRecoveryTarget) {
	if (left.kind !== right.kind) return false;
	return left.kind === 'create'
		? right.kind === 'create'
		: right.kind === 'poem' && left.poemId === right.poemId;
}

function serializedSizeBytes(serialized: string) {
	return new TextEncoder().encode(serialized).byteLength;
}

export function listPoemDraftRecoverySnapshots(
	userId: number,
	target?: PoemDraftRecoveryTarget,
): PoemDraftRecoverySnapshot[] {
	if (typeof window === 'undefined') return [];
	const storage = window.localStorage;
	const prefix = userPrefix(userId);
	const snapshots: PoemDraftRecoverySnapshot[] = [];
	const expiredKeys: string[] = [];

	for (let index = 0; index < storage.length; index += 1) {
		const key = storage.key(index);
		if (!key?.startsWith(prefix)) continue;
		const raw = storage.getItem(key);
		if (!raw) continue;
		if (serializedSizeBytes(raw) > POEM_DRAFT_RECOVERY_MAX_SNAPSHOT_BYTES) {
			expiredKeys.push(key);
			continue;
		}
		try {
			const parsed = sanitizeSnapshot(JSON.parse(raw));
			if (!parsed || parsed.userId !== userId) {
				expiredKeys.push(key);
				continue;
			}
			if (Date.parse(parsed.expiresAt) <= Date.now()) {
				expiredKeys.push(key);
				continue;
			}
			if (!target || targetMatches(parsed.target, target)) snapshots.push(parsed);
		} catch {
			expiredKeys.push(key);
		}
	}

	for (const key of expiredKeys) storage.removeItem(key);
	const ordered = snapshots.sort(
		(left, right) => Date.parse(right.savedAt) - Date.parse(left.savedAt),
	);
	for (const oldSnapshot of ordered.slice(POEM_DRAFT_RECOVERY_MAX_SNAPSHOTS)) {
		storage.removeItem(storageKey(userId, oldSnapshot.snapshotId));
	}
	return ordered.slice(0, POEM_DRAFT_RECOVERY_MAX_SNAPSHOTS);
}

export function writePoemDraftRecoverySnapshot(snapshot: PoemDraftRecoverySnapshot): boolean {
	if (typeof window === 'undefined' || !isSnapshot(snapshot)) return false;
	const safeSnapshot = sanitizeSnapshot(snapshot);
	if (!safeSnapshot) return false;
	const serialized = JSON.stringify(safeSnapshot);
	if (serializedSizeBytes(serialized) > POEM_DRAFT_RECOVERY_MAX_SNAPSHOT_BYTES) return false;

	const storage = window.localStorage;
	const key = storageKey(snapshot.userId, snapshot.snapshotId);
	const existingRaw = storage.getItem(key);
	if (existingRaw) {
		try {
			const existing = sanitizeSnapshot(JSON.parse(existingRaw));
			if (existing && existing.revision >= safeSnapshot.revision) return true;
		} catch {
			// Replace malformed content owned by this snapshot key.
		}
	}

	storage.setItem(key, serialized);
	const snapshots = listPoemDraftRecoverySnapshots(snapshot.userId);
	const excess = snapshots.length - POEM_DRAFT_RECOVERY_MAX_SNAPSHOTS;
	if (excess > 0) {
		for (const oldSnapshot of snapshots.slice(-excess)) {
			if (oldSnapshot.snapshotId !== snapshot.snapshotId) {
				storage.removeItem(storageKey(snapshot.userId, oldSnapshot.snapshotId));
			}
		}
	}
	return true;
}

export function removePoemDraftRecoverySnapshot(userId: number, snapshotId: string) {
	if (typeof window === 'undefined') return;
	window.localStorage.removeItem(storageKey(userId, snapshotId));
}

export function poemDraftRecoveryTargetsEqual(
	left: PoemDraftRecoveryTarget,
	right: PoemDraftRecoveryTarget,
) {
	return targetMatches(left, right);
}
