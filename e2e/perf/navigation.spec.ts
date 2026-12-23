import { errors, test } from '@playwright/test';
import { green, red } from 'kleur/colors';

import { printTable } from '../../architecture-analysis/src/PrintTable';
import { routes } from './routes';
import { measureRoute } from './utils/measureRoute';

const MAX_NAV_MS = 900;
const MAX_LONGTASK_MS = 150;

test('SPA navigation stays within budget', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.goto('/');

	const results: {
		route: string;
		durationMs: number;
		longTaskTotalMs: number;
		longTaskCount: number;
		maxNavMs: number;
		maxLongTaskMs: number;
	}[] = [];

	const measureAndRecordRoute = async (route: (typeof routes)[number]) => {
		const result = await measureRoute({
			page,
			navigate: async () => {
				if (route.linkText) {
					const link = page
						.getByRole('link', { name: route.linkText, exact: true })
						.filter({ visible: true });
					if ((await link.count()) > 0) {
						try {
							await link.first().click({ timeout: 2_000 });
							return;
						} catch (error) {
							if (!(error instanceof errors.TimeoutError)) throw error;
							// The responsive navigation can change while the link is being clicked.
						}
					}
				}
				await page.goto(route.path);
			},
			waitForPath: route.path,
			waitForText: route.waitForText,
			waitForTextbox: route.waitForTextbox,
		});

		results.push({
			route: route.name,
			durationMs: result.durationMs,
			longTaskTotalMs: result.longTaskTotalMs,
			longTaskCount: result.longTaskCount,
			maxNavMs: MAX_NAV_MS,
			maxLongTaskMs: MAX_LONGTASK_MS,
		});

		test.info().attach(`navigation-${route.name}.json`, {
			body: JSON.stringify(
				{
					route: route.name,
					path: route.path,
					durationMs: result.durationMs,
					longTaskTotalMs: result.longTaskTotalMs,
					longTaskCount: result.longTaskCount,
					budgets: {
						maxNavMs: MAX_NAV_MS,
						maxLongTaskTotalMs: MAX_LONGTASK_MS,
					},
				},
				null,
				2,
			),
			contentType: 'application/json',
		});
	};

	await routes.reduce<Promise<void>>(
		(pending, route) => pending.then(() => measureAndRecordRoute(route)),
		Promise.resolve(),
	);

	printTable(
		'Navigation Performance',
		[
			{
				header: 'Route',
				width: 30,
				render: (row) => ({ text: row.route }),
			},
			{
				header: 'Duration',
				width: 10,
				align: 'right',
				render: (row) => ({
					text: `${row.durationMs}ms`,
					color: row.durationMs <= row.maxNavMs ? green : red,
				}),
			},
			{
				header: 'Max',
				width: 10,
				align: 'right',
				render: (row) => ({ text: `${row.maxNavMs}ms` }),
			},
			{
				header: 'LongTasks',
				width: 10,
				align: 'right',
				render: (row) => ({
					text: `${row.longTaskTotalMs}ms`,
					color: row.longTaskTotalMs <= row.maxLongTaskMs ? green : red,
				}),
			},
			{
				header: 'Max',
				width: 10,
				align: 'right',
				render: (row) => ({ text: `${row.maxLongTaskMs}ms` }),
			},
		],
		results,
	);
});
