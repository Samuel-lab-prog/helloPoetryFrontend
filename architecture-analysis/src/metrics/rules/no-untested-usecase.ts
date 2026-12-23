import { red, green } from 'kleur/colors';
import type { ClocResult } from '../../Types';
import { printRulesTable, type TableColumn } from '../../PrintTable';

type Violation = {
	domain: string;
	useCasePath: string;
};

// Informational only. A test file establishes presence, not behavioral coverage.
export function checkUntestedUseCases(cloc: ClocResult): Violation[] {
	const flows = new Map<string, { domain: string; hasTest: boolean }>();
	for (const [rawPath, info] of Object.entries(cloc)) {
		if (rawPath === 'SUM' || rawPath === 'header' || !('code' in info)) continue;
		const file = rawPath.replaceAll('\\', '/');
		const match = file.match(/^src\/features\/([^/]+)\/use-cases\/([^/]+)\//);
		if (!match) continue;
		const [, domain, flow] = match;
		const key = `src/features/${domain}/use-cases/${flow}`;
		const entry = flows.get(key) ?? { domain, hasTest: false };
		if (/[.](?:test|spec)[.](?:ts|tsx)$/.test(file)) entry.hasTest = true;
		flows.set(key, entry);
	}
	return [...flows]
		.filter(([, entry]) => !entry.hasTest)
		.map(([useCasePath, entry]) => ({
			domain: entry.domain,
			useCasePath,
		}));
}

export function printNoUntestedUsecase(cloc: ClocResult): void {
	const violations = checkUntestedUseCases(cloc);

	if (violations.length === 0) {
		console.log(green('✔ Rules: All use-cases contain a test file'));
		return;
	}

	const columns: TableColumn<Violation>[] = [
		{
			header: 'FEATURE',
			width: 25,
			render: (v) => ({
				text: v.domain,
				color: red,
			}),
		},
		{
			header: 'USE-CASE PATH',
			width: 77,
			render: (v) => ({
				text: v.useCasePath,
			}),
		},
		{
			header: 'STATUS',
			width: 12,
			align: 'right',
			render: () => ({
				text: 'VIOLATION',
				color: red,
			}),
		},
	];

	printRulesTable(`Use-cases without a test file (${violations.length})`, columns, violations);
}
