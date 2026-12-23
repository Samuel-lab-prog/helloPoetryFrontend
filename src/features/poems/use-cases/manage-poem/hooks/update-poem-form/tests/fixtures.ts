import type { UpdatePoemType } from '../../../../../internal/forms/poemFormSchemas';

export const updatePoemData: UpdatePoemType = {
	id: 44,
	expectedUpdatedAt: '2026-06-20T12:00:00.000Z',
	title: 'Updated title',
	excerpt: 'Updated summary',
	content: 'This is updated poem content.',
	tags: ['updated'],
	status: 'draft',
	visibility: 'public',
	isCommentable: true,
	toUserIds: [],
};
