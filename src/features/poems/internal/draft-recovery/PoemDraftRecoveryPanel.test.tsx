// @vitest-environment happy-dom
import { renderWithProviders } from '@root/core/testing/renderWithProviders';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PoemDraftRecoveryPanel } from './PoemDraftRecoveryPanel';
import type { PoemDraftRecoverySnapshot } from './poemDraftRecoveryStorage';

function snapshot(id: string): PoemDraftRecoverySnapshot {
	return {
		formatVersion: 1,
		snapshotId: id,
		revision: 1,
		userId: 1,
		target: { kind: 'create', localId: id },
		values: {
			title: id,
			excerpt: '',
			content: 'A line',
			tags: [],
			status: 'draft',
			visibility: 'private',
			isCommentable: true,
			toUserIds: [],
		},
		serverUpdatedAt: null,
		savedAt: '2026-12-14T12:00:00.000Z',
		expiresAt: '2026-12-28T12:00:00.000Z',
	};
}

describe('PoemDraftRecoveryPanel', () => {
	it('shows the latest copy and reveals older copies on demand', () => {
		const onRecover = vi.fn();
		const onDiscard = vi.fn();
		renderWithProviders(
			<PoemDraftRecoveryPanel
				candidates={[snapshot('Latest'), snapshot('Older')]}
				storageAvailable
				status='local-saved'
				accountChanged={false}
				showPrivacyDisclosure={false}
				onRecover={onRecover}
				onDiscard={onDiscard}
			/>,
		);
		expect(screen.getByText(/Latest/)).toBeTruthy();
		expect(screen.queryByText(/Older/)).toBeNull();
		fireEvent.click(screen.getByRole('button', { name: 'Other copies (1)' }));
		expect(screen.getByText(/Older/)).toBeTruthy();
		fireEvent.click(screen.getAllByRole('button', { name: 'Recover copy' })[1]!);
		expect(onRecover).toHaveBeenCalledWith(snapshot('Older'));
		fireEvent.click(screen.getAllByRole('button', { name: 'Discard copy' })[1]!);
		expect(onDiscard).toHaveBeenCalledWith('Older');
	});
});
