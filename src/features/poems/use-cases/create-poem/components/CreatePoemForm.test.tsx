// @vitest-environment happy-dom
import { poems } from '@Api/poems/endpoints';
import { Provider } from '@BaseComponents';
import { createTestQueryClient } from '@root/core/testing/renderHookWithQueryClient';
import { clearTestAuthClient, setTestAuthClient } from '@root/test-support/authClientStore';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
	listPoemDraftRecoverySnapshots,
	POEM_DRAFT_RECOVERY_TTL_MS,
	writePoemDraftRecoverySnapshot,
} from '../../../internal/draft-recovery/poemDraftRecoveryStorage';
import { createdPoem } from '../hooks/tests/fixtures';
import { uploadPoemAudioFile } from '../utils/poemAudioUpload';
import { CreatePoemForm } from './CreatePoemForm';

vi.mock('../utils/poemAudioUpload', () => ({
	uploadPoemAudioFile: vi.fn().mockRejectedValue(new Error('Upload service unavailable')),
}));

describe('CreatePoemForm', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		clearTestAuthClient();
		window.localStorage.clear();
	});

	function renderCreatePoemForm() {
		const queryClient = createTestQueryClient();
		const router = createMemoryRouter(
			[
				{
					path: '/',
					element: (
						<QueryClientProvider client={queryClient}>
							<Provider forcedTheme='light'>
								<CreatePoemForm />
							</Provider>
						</QueryClientProvider>
					),
				},
				{ path: '/next', element: <p>Next page content</p> },
			],
			{ initialEntries: ['/'] },
		);
		return { ...render(<RouterProvider router={router} />), router };
	}

	it('does not create or offer a local recovery copy for a newly opened empty form', async () => {
		setTestAuthClient({ id: 905, role: 'author', status: 'active' });
		renderCreatePoemForm();

		await new Promise((resolve) => setTimeout(resolve, 350));
		expect(window.localStorage.length).toBe(0);
		expect(screen.queryByRole('region', { name: 'Local draft recovery options' })).toBeNull();
		expect(screen.queryByRole('button', { name: 'Recover copy' })).toBeNull();
	});

	it('leaves the editor without a browser warning and saves changed content during navigation', async () => {
		setTestAuthClient({ id: 906, role: 'author', status: 'active' });
		const confirm = vi.fn();
		vi.stubGlobal('confirm', confirm);
		const { router } = renderCreatePoemForm();
		fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), {
			target: { value: 'Saved before leaving' },
		});
		await screen.findByText('Changes not saved yet.');

		await act(() => router.navigate('/next'));

		expect(await screen.findByText('Next page content')).toBeTruthy();
		expect(confirm).not.toHaveBeenCalled();
		expect(listPoemDraftRecoverySnapshots(906)).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					values: expect.objectContaining({ title: 'Saved before leaving' }),
				}),
			]),
		);
	});

	it('preserves the form when audio upload fails after poem creation', async () => {
		const createPoem = vi.spyOn(poems.createPoem, 'mutate').mockResolvedValue(createdPoem);
		vi.spyOn(poems.updatePoemAudio, 'mutate').mockResolvedValue({ audioUrl: null });
		const { container } = renderCreatePoemForm();

		fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), {
			target: { value: 'A poem to keep' },
		});
		fireEvent.change(screen.getByRole('textbox', { name: 'Summary' }), {
			target: { value: 'A short test summary' },
		});
		fireEvent.change(screen.getByRole('textbox', { name: 'Content (Markdown)' }), {
			target: { value: 'The poem remains here.' },
		});
		const audioInput = container.querySelector('input[type="file"]');
		expect(audioInput).not.toBeNull();
		fireEvent.change(audioInput as HTMLInputElement, {
			target: { files: [new File(['audio'], 'reading.mp3', { type: 'audio/mpeg' })] },
		});

		const submitButton = screen.getByRole('button', { name: 'Create Poem' });
		await waitFor(() => expect((submitButton as HTMLButtonElement).disabled).toBe(false));
		fireEvent.click(submitButton);

		await waitFor(() => expect(createPoem).toHaveBeenCalledTimes(1));
		await waitFor(() =>
			expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe(
				'A poem to keep',
			),
		);
		expect(
			(screen.getByRole('textbox', { name: 'Content (Markdown)' }) as HTMLTextAreaElement).value,
		).toBe('The poem remains here.');
		expect((audioInput as HTMLInputElement).files?.[0]?.name).toBe('reading.mp3');
		expect(screen.getByText('Upload service unavailable')).toBeTruthy();
		expect(screen.getByText(/Your poem was created/)).toBeTruthy();

		fireEvent.click(screen.getByRole('button', { name: 'Retry audio upload' }));
		await waitFor(() => expect(uploadPoemAudioFile).toHaveBeenCalledTimes(2));
		expect(createPoem).toHaveBeenCalledTimes(1);
	});

	it('keeps the literary preview in sync with title and poem content', async () => {
		renderCreatePoemForm();

		fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), {
			target: { value: 'A line kept close' },
		});
		fireEvent.change(screen.getByRole('textbox', { name: 'Content (Markdown)' }), {
			target: { value: 'The first line stays in the preview.' },
		});

		const preview = screen.getByRole('region', { name: 'Poem preview' });
		await waitFor(() => expect(preview.textContent).toContain('A line kept close'));
		await waitFor(() =>
			expect(preview.textContent).toContain('The first line stays in the preview.'),
		);
		expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe(
			'A line kept close',
		);
	});

	it('preserves the form when poem creation itself fails', async () => {
		const createPoem = vi
			.spyOn(poems.createPoem, 'mutate')
			.mockRejectedValue(new Error('Network unavailable'));
		renderCreatePoemForm();

		fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), {
			target: { value: 'A poem to keep' },
		});
		fireEvent.change(screen.getByRole('textbox', { name: 'Summary' }), {
			target: { value: 'A short test summary' },
		});
		fireEvent.change(screen.getByRole('textbox', { name: 'Content (Markdown)' }), {
			target: { value: 'The poem remains here.' },
		});

		const submitButton = screen.getByRole('button', { name: 'Create Poem' });
		await waitFor(() => expect((submitButton as HTMLButtonElement).disabled).toBe(false));
		fireEvent.click(submitButton);

		await waitFor(() => expect(createPoem).toHaveBeenCalledTimes(1));
		expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe(
			'A poem to keep',
		);
		expect(
			(screen.getByRole('textbox', { name: 'Content (Markdown)' }) as HTMLTextAreaElement).value,
		).toBe('The poem remains here.');
		expect(screen.getByText('Error creating the poem. Please try again later.')).toBeTruthy();
	});

	it('offers explicit local recovery and clears its snapshot after the server confirms creation', async () => {
		setTestAuthClient({ id: 903, role: 'author', status: 'active' });
		const snapshotId = 'recoverable-create-snapshot';
		const now = new Date();
		writePoemDraftRecoverySnapshot({
			formatVersion: 1,
			snapshotId,
			revision: 1,
			userId: 903,
			target: { kind: 'create', localId: 'previous-create' },
			values: {
				title: 'Recovered title',
				excerpt: 'A recovered summary',
				content: 'A recovered poem with sufficient text to save safely.',
				tags: ['memory'],
				status: 'draft',
				visibility: 'private',
				isCommentable: true,
				toUserIds: [],
			},
			serverUpdatedAt: null,
			savedAt: now.toISOString(),
			expiresAt: new Date(now.getTime() + POEM_DRAFT_RECOVERY_TTL_MS).toISOString(),
		});
		const createPoem = vi.spyOn(poems.createPoem, 'mutate').mockResolvedValue(createdPoem);
		renderCreatePoemForm();

		expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe('');
		act(() => fireEvent.click(screen.getByRole('button', { name: 'Recover copy' })));
		await waitFor(() =>
			expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe(
				'Recovered title',
			),
		);
		expect(screen.getByText(/still unsaved on the server/i)).toBeTruthy();

		act(() => fireEvent.click(screen.getByRole('button', { name: 'Create Poem' })));
		await waitFor(() => expect(createPoem).toHaveBeenCalledOnce());
		await waitFor(() =>
			expect(
				window.localStorage.getItem(`hello-poetry:poem-draft-recovery:v1:903:${snapshotId}`),
			).toBeNull(),
		);
	});

	it('keeps privacy details behind a compact, accessible disclosure control', () => {
		renderCreatePoemForm();

		const learnMore = screen.getByRole('button', { name: 'Learn more' });
		expect(screen.getByText('Temporary local copy')).toBeTruthy();
		expect(screen.queryByText(/not encrypted/i)).toBeNull();
		expect(learnMore.getAttribute('aria-expanded')).toBe('false');

		fireEvent.click(learnMore);
		expect(screen.getByRole('note').textContent).toMatch(/not encrypted/i);
		expect(screen.getByRole('note').textContent).toMatch(/14 days/i);
		expect(screen.getByRole('button', { name: 'Show less' }).getAttribute('aria-expanded')).toBe(
			'true',
		);
	});

	it('shows one concise warning when browser storage is unavailable on page load', () => {
		setTestAuthClient({ id: 904, role: 'author', status: 'active' });
		const storageDescriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');
		Object.defineProperty(window, 'localStorage', {
			configurable: true,
			get: () => {
				throw new DOMException('Storage disabled', 'SecurityError');
			},
		});

		try {
			renderCreatePoemForm();
			expect(screen.getByRole('alert').textContent).toMatch(/Could not keep a local copy/i);
			expect(screen.getAllByRole('alert')).toHaveLength(1);
		} finally {
			if (storageDescriptor) Object.defineProperty(window, 'localStorage', storageDescriptor);
		}
	});
});
