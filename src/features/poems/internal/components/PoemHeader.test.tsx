// @vitest-environment happy-dom
import { renderWithProviders } from '@root/core/testing/renderWithProviders';
import { system } from '@root/core/themes/main';
import { getModerationColors } from '@root/core/themes/moderationColors';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PoemHeader } from './PoemHeader';

describe('poem moderation notices', () => {
	it.each([
		['pending', 'Pending moderation'],
		['rejected', 'Moderator reason'],
		['removed', 'Poem removed'],
	] as const)('shows the %s notice with its own color tokens', (status, label) => {
		renderWithProviders(
			<PoemHeader poem={{ title: 'Poem', excerpt: null, tags: [], moderationStatus: status }} />,
		);
		expect(screen.getByText(label)).toBeTruthy();
		expect(getModerationColors(status).text).toBe(`moderation.${status}.text`);
		expect(system.token(`colors.moderation.${status}.text`)).toBeTruthy();
		expect(system.token(`colors.moderation.${status}.surface`)).toBeTruthy();
		expect(system.token(`colors.moderation.${status}.border`)).toBeTruthy();
	});

	it('does not show a notice for approved poems', () => {
		renderWithProviders(
			<PoemHeader
				poem={{ title: 'Poem', excerpt: null, tags: [], moderationStatus: 'approved' }}
			/>,
		);
		expect(screen.queryByText('Pending moderation')).toBeNull();
		expect(screen.queryByText('Moderator reason')).toBeNull();
		expect(screen.queryByText('Poem removed')).toBeNull();
	});
});
