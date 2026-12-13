// @vitest-environment happy-dom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, useLocation } from 'react-router-dom';

import { getPageTitle, usePageTitle } from './pageTitle';

function PageTitleHarness() {
	const { pathname } = useLocation();
	usePageTitle(pathname);
	return (
		<>
			<Link to='/my-profile/collections'>Collections</Link>
			<Link to='/poems/quiet-river/12/immersive'>Immersive</Link>
		</>
	);
}

describe('page titles', () => {
	it.each([
		['/', 'Início'],
		['/poets', 'Descobrir autores'],
		['/poems/new', 'Escrever poema'],
		['/poems/quiet-river/12', 'Poema'],
		['/poems/quiet-river/12/immersive', 'Leitura imersiva'],
		['/authors/42', 'Perfil do autor'],
		['/login', 'Entrar'],
		['/register', 'Criar conta'],
		['/admin', 'Administração'],
		['/admin/moderation', 'Moderação de poemas'],
		['/my-profile', 'Meu perfil'],
		['/my-profile/collections', 'Minhas coleções'],
		['/my-profile/friend-requests', 'Pedidos de amizade'],
		['/my-profile/poems', 'Meus poemas'],
		['/my-profile/saved-poems', 'Poemas salvos'],
		['/notifications', 'Notificações'],
		['/unknown', 'Página não encontrada'],
	])('names %s as %s', (pathname, title) => {
		expect(getPageTitle(pathname)).toBe(title);
	});

	it('updates the browser tab title when navigation changes pages', async () => {
		render(
			<MemoryRouter initialEntries={['/poems/new']}>
				<PageTitleHarness />
			</MemoryRouter>,
		);

		await waitFor(() => expect(document.title).toBe('Escrever poema | HelloPoetry'));
		fireEvent.click(screen.getByRole('link', { name: 'Collections' }));
		await waitFor(() => expect(document.title).toBe('Minhas coleções | HelloPoetry'));
	});
});
