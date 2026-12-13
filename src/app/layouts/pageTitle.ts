import { useEffect } from 'react';

const pageTitles: Array<[RegExp, string]> = [
	[/^\/$/, 'Início'],
	[/^\/poets\/?$/, 'Descobrir autores'],
	[/^\/poems\/new\/?$/, 'Escrever poema'],
	[/^\/poems\/(?:[^/]+\/)?[^/]+\/immersive\/?$/, 'Leitura imersiva'],
	[/^\/poems\/(?:[^/]+\/)?[^/]+\/?$/, 'Poema'],
	[/^\/authors\/[^/]+\/?$/, 'Perfil do autor'],
	[/^\/login\/?$/, 'Entrar'],
	[/^\/register\/?$/, 'Criar conta'],
	[/^\/admin\/moderation\/?$/, 'Moderação de poemas'],
	[/^\/admin\/?$/, 'Administração'],
	[/^\/my-profile\/collections\/?$/, 'Minhas coleções'],
	[/^\/my-profile\/friend-requests\/?$/, 'Pedidos de amizade'],
	[/^\/my-profile\/saved-poems\/?$/, 'Poemas salvos'],
	[/^\/my-profile\/poems\/?$/, 'Meus poemas'],
	[/^\/my-profile\/?$/, 'Meu perfil'],
	[/^\/notifications\/?$/, 'Notificações'],
];

export function getPageTitle(pathname: string) {
	return pageTitles.find(([path]) => path.test(pathname))?.[1] ?? 'Página não encontrada';
}

export function usePageTitle(pathname: string) {
	useEffect(() => {
		document.title = `${getPageTitle(pathname)} | HelloPoetry`;
	}, [pathname]);
}
