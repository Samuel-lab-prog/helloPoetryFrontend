import { expect, test } from '@playwright/test';

import { mockLoggedOutHome } from './helpers';

for (const width of [320, 390, 768, 1440]) {
	test(`keeps discovery readable at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		await mockLoggedOutHome(page);
		await page.goto('/');

		await expect(page.getByRole('main', { name: 'Poem discovery' })).toBeVisible();
		await expect(page.getByText('Discover poems')).toHaveCount(0);
		await expect(page.getByRole('textbox', { name: 'Search poems' })).toBeVisible();
		await page.getByRole('button', { name: 'Search filters' }).click();
		await expect(page.getByRole('textbox', { name: 'Tags (0/5)' })).toBeVisible();

		const main = page.getByRole('main');
		expect(await main.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);

		if (width < 992) {
			const navigation = page.getByRole('navigation', { name: 'Main navigation' });
			await expect(navigation.getByRole('link', { name: 'Home' })).toBeVisible();
			await expect(navigation.getByRole('link', { name: 'Poets' })).toBeVisible();
		}
	});
}
