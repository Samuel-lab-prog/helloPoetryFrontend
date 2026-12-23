import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { checkFeatureOrganization, classifyCoreFeatureViolations } from './module-boundaries.mjs';

const require = createRequire(import.meta.url);
const config = require('../../../.dependency-cruiser.cjs');

function matches(pattern, value) {
	return (Array.isArray(pattern) ? pattern : [pattern]).some((item) =>
		new RegExp(item).test(value),
	);
}

function applies(filter = {}, file) {
	return (
		(!filter.path || matches(filter.path, file)) &&
		(!filter.pathNot || !matches(filter.pathNot, file))
	);
}

function matchingRules(from, to) {
	return config.forbidden
		.filter((rule) => rule.from?.path && rule.to?.path)
		.filter((rule) => applies(rule.from, from) && applies(rule.to, to))
		.map((rule) => rule.name);
}

test('core to feature imports are blocked even when the feature path is public', () => {
	assert.equal(
		config.forbidden.find((rule) => rule.name === 'core-is-independent').severity,
		'error',
	);
	assert.ok(
		matchingRules('src/core/http/client.ts', 'src/features/auth/public/index.ts').includes(
			'core-is-independent',
		),
	);
});

test('cross-feature public paths are allowed while private paths are blocked', () => {
	assert.deepEqual(
		matchingRules(
			'src/features/users/use-cases/profile/Page.tsx',
			'src/features/auth/public/index.ts',
		),
		[],
	);
	assert.ok(
		matchingRules(
			'src/features/users/use-cases/profile/Page.tsx',
			'src/features/auth/use-cases/login/Page.tsx',
		).some((name) => name.startsWith('cross-feature-users-to-auth-')),
	);
	assert.deepEqual(
		matchingRules(
			'src/features/users/use-cases/profile/Page.tsx',
			'src/features/users/internal/auth.ts',
		),
		[],
	);
});

test('core and features cannot depend on app composition', () => {
	assert.equal(
		config.forbidden.find((rule) => rule.name === 'features-do-not-import-app-composition')
			.severity,
		'error',
	);
	assert.ok(
		matchingRules('src/features/users/use-cases/profile/Page.tsx', 'src/app/App.tsx').includes(
			'features-do-not-import-app-composition',
		),
	);
	assert.ok(
		matchingRules('src/core/api/client.ts', 'src/app/App.tsx').includes('core-is-independent'),
	);
});

test('app composes feature public APIs and route pages only', () => {
	assert.deepEqual(
		matchingRules('src/app/routes/router.tsx', 'src/features/auth/public/index.ts'),
		[],
	);
	assert.deepEqual(
		matchingRules('src/app/routes/router.tsx', 'src/features/auth/use-cases/login/Page.tsx'),
		[],
	);
	assert.ok(
		matchingRules(
			'src/app/routes/router.tsx',
			'src/features/auth/use-cases/login/hooks/useLogin.ts',
		).includes('app-uses-feature-entrypoints'),
	);
	assert.ok(
		matchingRules('src/app/routes/router.tsx', 'src/features/auth/internal/session.ts').includes(
			'app-uses-feature-entrypoints',
		),
	);
});

test('test support is available to tests but blocked from production modules', () => {
	assert.ok(
		matchingRules(
			'src/features/poems/use-cases/list/usePoems.ts',
			'src/test-support/authClientStore.ts',
		).includes('test-support-is-private-to-tests'),
	);
	assert.deepEqual(
		matchingRules(
			'src/features/poems/use-cases/list/tests/usePoems.test.tsx',
			'src/test-support/authClientStore.ts',
		),
		[],
	);
});

test('only exact documented legacy core edges are grandfathered', () => {
	const edge = {
		from: 'src/core/legacy/example.ts',
		to: 'src/features/auth/public/example.ts',
		reason: 'Synthetic fixture for exact-edge policy testing.',
	};
	const knownViolation = {
		from: edge.from,
		to: edge.to,
		rule: { name: 'core-is-independent', severity: 'error' },
	};
	const result = classifyCoreFeatureViolations([knownViolation], [edge]);
	assert.equal(result.knownLegacy.length, 1);
	assert.deepEqual(result.blocking, []);
	assert.deepEqual(result.staleLegacy, []);

	const newEdge = { ...knownViolation, to: 'src/features/auth/public/newModule.ts' };
	const unapproved = classifyCoreFeatureViolations([newEdge], [edge]);
	assert.deepEqual(unapproved.knownLegacy, []);
	assert.deepEqual(unapproved.blocking, [newEdge]);
	assert.deepEqual(unapproved.staleLegacy, [edge]);
});

test('checks ownership within a feature and keeps public modules independent of flows', () => {
	const from = 'src/features/poems/use-cases/create-poem/Page.tsx';
	const privateFlow = 'src/features/poems/use-cases/manage-poem/Form.tsx';
	const shared = 'src/features/poems/internal/forms/poemFormSchemas.ts';
	const publicModule = 'src/features/poems/public/queries.ts';
	const findings = checkFeatureOrganization([
		{ source: from, dependencies: [{ resolved: privateFlow }, { resolved: shared }] },
		{ source: publicModule, dependencies: [{ resolved: privateFlow }] },
	]);
	assert.deepEqual(
		findings.map((finding) => finding.rule),
		['cross-use-case-import', 'public-imports-use-case'],
	);
});

test('blocks production imports of fixtures and permits the documented admin composition', () => {
	const admin = 'src/features/poems/use-cases/admin/Page.tsx';
	const form = 'src/features/poems/use-cases/create-poem/components/CreatePoemForm.tsx';
	const fixture = 'src/features/poems/internal/hooks/tests/fixtures.ts';
	assert.deepEqual(
		checkFeatureOrganization([
			{ source: admin, dependencies: [{ resolved: form }, { resolved: fixture }] },
			{
				source: 'src/features/poems/internal/hooks/tests/example.test.ts',
				dependencies: [{ resolved: fixture }],
			},
		]),
		[{ from: admin, to: fixture, rule: 'production-imports-test-helper' }],
	);
});

test('keeps React Query in hooks outside route pages', () => {
	const page = 'src/features/feed/use-cases/home/Page.tsx';
	const hook = 'src/features/feed/use-cases/home/hooks/useHomePoemSearch.ts';
	const dependency = {
		module: '@tanstack/react-query',
		resolved: 'node_modules/@tanstack/react-query/build/index.js',
	};
	assert.deepEqual(
		checkFeatureOrganization([
			{ source: page, dependencies: [dependency] },
			{ source: hook, dependencies: [dependency] },
		]),
		[{ from: page, to: dependency.resolved, rule: 'page-imports-react-query' }],
	);
});
