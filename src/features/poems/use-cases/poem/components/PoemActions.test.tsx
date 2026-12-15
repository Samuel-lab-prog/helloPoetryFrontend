// @vitest-environment happy-dom
import { renderWithProviders } from '@root/core/testing/renderWithProviders';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PoemActions } from './PoemActions';

const props = {
	authClientId: 1,
	isAuthor: false,
	likedPoem: false,
	isSaved: false,
	isUpdatingLike: false,
	isSavingPoem: false,
	onToggleLike: vi.fn(async () => {}),
	onToggleSave: vi.fn(async () => {}),
};

describe('PoemActions', () => {
	it('hides saving for the author while keeping other actions', () => {
		renderWithProviders(<PoemActions {...props} isAuthor />);
		expect(screen.queryByRole('button', { name: 'Save poem' })).toBeNull();
		expect(screen.getByRole('button', { name: 'Like poem' })).toBeTruthy();
	});

	it('offers saving to other authenticated readers', () => {
		renderWithProviders(<PoemActions {...props} />);
		expect(screen.getByRole('button', { name: 'Save poem' })).toBeTruthy();
	});
});
