export function classifyCoreFeatureViolations(violations, legacyDependencies) {
	const legacyByEdge = new Map(
		legacyDependencies.map((entry) => [`${entry.from}\0${entry.to}`, entry]),
	);
	const observedLegacyEdges = new Set();
	const knownLegacy = [];
	const blocking = [];

	for (const violation of violations) {
		const edge = `${violation.from}\0${violation.to}`;
		const legacy =
			violation.rule?.name === 'core-is-independent' ? legacyByEdge.get(edge) : undefined;

		if (legacy) {
			knownLegacy.push({ violation, reason: legacy.reason });
			observedLegacyEdges.add(edge);
		} else {
			blocking.push(violation);
		}
	}

	const staleLegacy = legacyDependencies.filter(
		(entry) => !observedLegacyEdges.has(`${entry.from}\0${entry.to}`),
	);

	return { knownLegacy, blocking, staleLegacy };
}

// The admin page intentionally composes the poem forms into one workspace.
const allowedFlowImports = new Set([
	'src/features/poems/use-cases/admin/Page.tsx -> src/features/poems/use-cases/create-poem/components/CreatePoemForm.tsx',
	'src/features/poems/use-cases/admin/Page.tsx -> src/features/poems/use-cases/manage-poem/components/DeletePoemForm.tsx',
	'src/features/poems/use-cases/admin/Page.tsx -> src/features/poems/use-cases/manage-poem/components/UpdatePoemForm.tsx',
]);

export function checkFeatureOrganization(modules) {
	const findings = [];
	const normalize = (value) => (value ?? '').replaceAll('\\', '/');
	const isTest = (value) => /\/(?:tests?|test-support|testing)\/|[.](?:test|spec)[.]/.test(value);
	const flow = /^src\/features\/([^/]+)\/use-cases\/([^/]+)\//;
	const publicModule = /^src\/features\/[^/]+\/public\//;

	for (const module of modules) {
		const from = normalize(module.source);
		if (!from.startsWith('src/') || isTest(from)) continue;
		for (const dependency of module.dependencies ?? []) {
			const to = normalize(dependency.resolved);
			if (
				from.startsWith('src/features/') &&
				from.endsWith('/Page.tsx') &&
				dependency.module === '@tanstack/react-query'
			) {
				findings.push({ from, to, rule: 'page-imports-react-query' });
				continue;
			}
			if (!to.startsWith('src/')) continue;
			const sourceFlow = from.match(flow);
			const targetFlow = to.match(flow);
			let rule;
			if (isTest(to)) rule = 'production-imports-test-helper';
			else if (publicModule.test(from) && targetFlow) rule = 'public-imports-use-case';
			else if (
				sourceFlow &&
				targetFlow &&
				sourceFlow[1] === targetFlow[1] &&
				sourceFlow[2] !== targetFlow[2] &&
				!allowedFlowImports.has(`${from} -> ${to}`)
			)
				rule = 'cross-use-case-import';
			if (rule) findings.push({ from, to, rule });
		}
	}
	return findings;
}
