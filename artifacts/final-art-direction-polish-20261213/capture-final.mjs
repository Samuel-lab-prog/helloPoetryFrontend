import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const outputDirectory = new URL('./captures/', import.meta.url);
await mkdir(outputDirectory, { recursive: true });
const browser = await chromium.launch({ headless: true });

for (const device of [
	{ name: 'desktop', viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 },
	{
		name: 'mobile',
		viewport: { width: 390, height: 844 },
		deviceScaleFactor: 2,
		isMobile: true,
		hasTouch: true,
	},
]) {
	const context = await browser.newContext(device);
	const page = await context.newPage();
	await page.goto('http://127.0.0.1:4198/', { waitUntil: 'networkidle' });
	await page.getByRole('heading', { name: 'Discover poems' }).waitFor();
	await page.getByText('Logged Out Test Poem', { exact: true }).first().waitFor();
	await page.screenshot({
		path: fileURLToPath(new URL(`${device.name}-home.png`, outputDirectory)),
		fullPage: true,
	});
	await page.getByRole('button', { name: 'Search filters' }).click();
	await page.getByRole('textbox', { name: 'Tags (up to 5)' }).waitFor();
	await page.screenshot({
		path: fileURLToPath(new URL(`${device.name}-home-filters-expanded.png`, outputDirectory)),
		fullPage: true,
	});
	await page.goto('http://127.0.0.1:4198/poems/logged-out-test-poem/101', {
		waitUntil: 'networkidle',
	});
	await page.getByRole('heading', { name: 'Logged Out Test Poem' }).waitFor();
	await page.screenshot({
		path: fileURLToPath(new URL(`${device.name}-poem.png`, outputDirectory)),
		fullPage: true,
	});
	await context.close();
}

await browser.close();
