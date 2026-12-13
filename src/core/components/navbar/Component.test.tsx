// @vitest-environment happy-dom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { Navbar } from './Component';

function renderNavbar(isAuthenticated: boolean) {
	return render(
		<ChakraProvider value={defaultSystem}>
			<MemoryRouter>
				<Navbar
					links={[
						{ to: '/', label: 'Home' },
						{ to: '/notifications', label: 'Notifications' },
						{ to: '/admin/moderation', label: 'Moderation' },
					]}
					isAuthenticated={isAuthenticated}
					canUseAuthenticatedShortcuts={isAuthenticated}
					unreadCount={3}
					profile={{ avatarUrl: null, name: 'Ana Poet', nickname: 'ana' }}
					moderationPendingCount={2}
				/>
			</MemoryRouter>
		</ChakraProvider>,
	);
}

describe('Navbar', () => {
	it('renders the authentication and profile state supplied by the composition root', () => {
		renderNavbar(true);

		expect(screen.getByRole('link', { name: 'AP Ana Poet' })).toBeTruthy();
		expect(screen.getAllByRole('link', { name: /^Notificações 3$/ }).length).toBeGreaterThan(0);
		expect(screen.queryByRole('link', { name: 'Entrar' })).toBeNull();
		expect(screen.getAllByText('3').length).toBeGreaterThan(0);
	});

	it('keeps the accessible names aligned with the visible sign-in and registration labels', () => {
		renderNavbar(false);

		expect(screen.getByRole('link', { name: 'Sign in' })).toBeTruthy();
		expect(screen.getByRole('link', { name: 'Sign up' })).toBeTruthy();
	});
});
