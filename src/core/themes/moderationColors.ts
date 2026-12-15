export function getModerationColors(status: string) {
	if (
		status === 'pending' ||
		status === 'approved' ||
		status === 'rejected' ||
		status === 'removed'
	) {
		return {
			text: `moderation.${status}.text`,
			surface: `moderation.${status}.surface`,
			border: `moderation.${status}.border`,
		};
	}
	return { text: 'muted', surface: 'surface', border: 'border' };
}
