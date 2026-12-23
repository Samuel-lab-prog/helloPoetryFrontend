import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { collectExternalPublicImports } from './public-imports.mjs';

const testPath = /\/(?:tests?|test-support|testing)\/|[.](?:test|spec)[.]/;

export function collectOrganizationSignals(modules, root = process.cwd()) {
	const largeHooks = [];
	const inlineQueryKeys = [];
	const publicModules = new Set();
	for (const module of modules) {
		const source = (module.source ?? '').replaceAll('\\', '/');
		if (!/^src\/.*[.]tsx?$/.test(source) || testPath.test(source)) continue;
		const publicMatch = source.match(/^src\/features\/([^/]+)\/public\//);
		if (publicMatch && !source.endsWith('/index.ts')) publicModules.add(source);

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
	const externalImports = collectExternalPublicImports(modules, root);
	return {
		largeHooks: largeHooks.sort((a, b) => b.lines - a.lines),
		inlineQueryKeys,
		publicWithoutExternalImport: [...publicModules]
			.filter((file) => !externalImports.has(file))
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
		`Public modules without an external consumer: ${signals.publicWithoutExternalImport.length}`,
	);
	console.log('  Review internal consumers and exports before changing visibility.');
	for (const item of signals.publicWithoutExternalImport) console.log(`  ${item}`);
}
