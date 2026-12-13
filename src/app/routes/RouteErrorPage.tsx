import { AuthRouteErrorPage } from '@features/auth/public';
import { useLocation } from 'react-router-dom';

import { usePageTitle } from '../layouts/pageTitle';

export function RouteErrorPage() {
	const { pathname } = useLocation();
	usePageTitle(pathname);
	return <AuthRouteErrorPage />;
}
