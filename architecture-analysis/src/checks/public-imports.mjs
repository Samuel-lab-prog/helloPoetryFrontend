import path from 'node:path';
import ts from 'typescript';

const normalize = (value) => value.replaceAll('\\', '/');
const featureOf = (file) => file.match(/^src\/features\/([^/]+)\//)?.[1];
const isPublic = (file) => /^src\/features\/[^/]+\/public\//.test(file);
const isTest = (file) => /\/(?:tests?|test-support|testing)\/|[.](?:test|spec)[.]/.test(file);

export function collectExternalPublicImports(modules, root = process.cwd()) {
	const config = ts.readConfigFile(path.join(root, 'tsconfig.app.json'), ts.sys.readFile);
	if (config.error) throw new Error('Cannot read TypeScript configuration');
	const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
	const program = ts.createProgram(parsed.fileNames, parsed.options);
	const checker = program.getTypeChecker();
	const used = new Set();
	const production = new Set(modules.map((m) => normalize(m.source ?? '')));
	const relative = (file) => normalize(path.relative(root, file.fileName));
	const canonical = (symbol) =>
		symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
	const markFile = (file, source) => {
		const target = relative(file);
		if (isPublic(target) && featureOf(target) !== featureOf(source)) used.add(target);
	};

	// Follow re-exports as well as the final declaration, including public facades
	// that re-export a declaration owned by core.
	function traceExport(moduleSymbol, selected, source, visited = new Set()) {
		if (!moduleSymbol || visited.has(moduleSymbol)) return;
		visited.add(moduleSymbol);
		const exports = checker.getExportsOfModule(moduleSymbol);
		if (!exports.some((item) => canonical(item) === selected)) return;
		for (const declaration of moduleSymbol.declarations ?? []) {
			const file = declaration.getSourceFile();
			markFile(file, source);
			if (!ts.isSourceFile(declaration)) continue;
			for (const statement of file.statements) {
				if (!ts.isExportDeclaration(statement) || !statement.moduleSpecifier) continue;
				traceExport(
					checker.getSymbolAtLocation(statement.moduleSpecifier),
					selected,
					source,
					visited,
				);
			}
		}
	}
	function markSymbol(symbol, source, moduleSymbol) {
		const selected = canonical(symbol);
		if (!selected) return;
		for (const declaration of selected.declarations ?? [])
			markFile(declaration.getSourceFile(), source);
		traceExport(moduleSymbol, selected, source);
	}
	for (const file of program.getSourceFiles()) {
		const source = relative(file);
		if (!production.has(source) || !source.startsWith('src/') || isTest(source)) continue;
		function visit(node) {
			if (ts.isImportDeclaration(node)) {
				const moduleSymbol = checker.getSymbolAtLocation(node.moduleSpecifier);
				const clause = node.importClause;
				if (!clause && moduleSymbol) {
					for (const declaration of moduleSymbol.declarations ?? [])
						markFile(declaration.getSourceFile(), source);
				}
				if (clause?.name)
					markSymbol(checker.getSymbolAtLocation(clause.name), source, moduleSymbol);
				const bindings = clause?.namedBindings;
				if (bindings && ts.isNamedImports(bindings)) {
					for (const element of bindings.elements)
						markSymbol(checker.getSymbolAtLocation(element.name), source, moduleSymbol);
				} else if (bindings && moduleSymbol) {
					for (const symbol of checker.getExportsOfModule(moduleSymbol))
						markSymbol(symbol, source, moduleSymbol);
				}
			} else if (
				ts.isCallExpression(node) &&
				node.expression.kind === ts.SyntaxKind.ImportKeyword &&
				node.arguments[0]
			) {
				const moduleSymbol = checker.getSymbolAtLocation(node.arguments[0]);
				if (moduleSymbol)
					for (const symbol of checker.getExportsOfModule(moduleSymbol))
						markSymbol(symbol, source, moduleSymbol);
			}
			ts.forEachChild(node, visit);
		}
		visit(file);
	}
	return used;
}
