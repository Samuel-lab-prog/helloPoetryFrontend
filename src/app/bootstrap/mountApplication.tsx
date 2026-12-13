import '../../core/themes/fonts.css';

import { registerEventListeners } from '@Events';
import { queryClient } from '@QueryClient';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from '../App';
import { AppProviders } from '../providers/AppProviders';

export function mountApplication(element: HTMLElement) {
	registerEventListeners(queryClient);
	createRoot(element).render(
		<StrictMode>
			<AppProviders>
				<App />
			</AppProviders>
		</StrictMode>,
	);
}
