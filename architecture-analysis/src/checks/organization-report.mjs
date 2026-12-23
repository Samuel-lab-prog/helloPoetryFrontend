import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const testPath = /\/(?:tests?|test-support|testing)\/|[.](?:test|spec)[.]/;

export function collectOrganizationSignals(modules, root = process.cwd()) {
	const largeHooks = [];
	const inlineQueryKeys = [];
	const publicModules = new Set();
	const directExternalImports = new Set();
	for (const module of modules) {
		const source = (module.source ?? '').replaceAll('\\', '/');
		if (!/^src\/.*[.]tsx?$/.test(source) || testPath.test(source)) continue;
		const publicMatch = source.match(/^src\/features\/([^/]+)\/public\//);
		if (publicMatch && !source.endsWith('/index.ts')) publicModules.add(source);
		for (const dependency of module.dependencies ?? []) {
			const target = (dependency.resolved ?? '').replaceAll('\\', '/');
			const feature = target.match(/^src\/features\/([^/]+)\/public\//)?.[1];
			if (
				feature &&
				!source.startsWith(`src/features/${feature}/`) &&
				!source.endsWith('/index.ts')
			) {
				directExternalImports.add(target);
			}
		}
		const text = readFileSync(path.join(root, source), 'utf8');
		const tree = ts.createSourceFile(source, text, ts.ScriptTarget.Latest, true);
		let mutations = 0;
		function visit(node) {
			if (ts.isCallExpression(node) && node.expression.getText(tree) === 'useMutation') mutations++;
			if (
				ts.isPropertyAssignment(node) &&
				node.name.getText(tree) === 'queryKey' &&
				ts.isArrayLiteralExpression(node.initializer)
			) {
				inlineQueryKeys.push(
					`${source}:${tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1}`,
				);
			}
			ts.forEachChild(node, visit);
		}
		visit(tree);
		const lines = text.split('\n').length;
		if (/\/use[A-Z][^/]*[.]tsx?$/.test(source) && (lines > 250 || mutations > 2)) {
			largeHooks.push({ source, lines, mutations });
		}
	}
	return {
		largeHooks: largeHooks.sort((a, b) => b.lines - a.lines),
		inlineQueryKeys,
		publicWithoutDirectExternalImport: [...publicModules]
			.filter((file) => !directExternalImports.has(file))
			.sort(),
	};
}

export function printOrganizationSignals(signals) {
	console.log('\nOrganization review signals (informational):');
	console.log(`Hooks over 250 lines or with more than 2 mutations: ${signals.largeHooks.length}`);
	for (const item of signals.largeHooks.slice(0, 15))
		console.log(`  ${item.source}: ${item.lines} lines, ${item.mutations} mutations`);
	console.log(`Inline query keys: ${signals.inlineQueryKeys.length}`);
	for (const item of signals.inlineQueryKeys.slice(0, 15)) console.log(`  ${item}`);
	console.log(
		`Public modules without a direct external import: ${signals.publicWithoutDirectExternalImport.length}`,
	);
	console.log(
		'  Imports through barrels may consume these modules. Review before changing visibility.',
	);
	for (const item of signals.publicWithoutDirectExternalImport.slice(0, 15))
		console.log(`  ${item}`);
}
