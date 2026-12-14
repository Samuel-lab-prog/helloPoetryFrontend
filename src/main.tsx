import { mountApplication } from './app/bootstrap/mountApplication';

const preloadReloadKey = 'hello-poetry:preload-error-reload';
const reloadCooldownMs = 30_000;

window.addEventListener('vite:preloadError', (event) => {
	try {
		const lastReload = Number(sessionStorage.getItem(preloadReloadKey) ?? 0);
		if (Date.now() - lastReload < reloadCooldownMs) return;
		sessionStorage.setItem(preloadReloadKey, String(Date.now()));
	} catch {
		// If session storage is unavailable, keep Vite's original import error.
		return;
	}

	event.preventDefault();
	window.location.reload();
});

mountApplication(document.getElementById('root')!);
