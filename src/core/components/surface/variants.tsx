import { type BoxProps } from '@chakra-ui/react';

const baseStyle: BoxProps = {
	px: { base: 4, md: 6 },
	py: { base: 5, md: 7 },
};

/**
 * Shared surface variants for cards/panels and layout containers.
 */
export const surfaceVariants = {
	panel: {
		...baseStyle,
		borderTop: '1px solid',
		borderColor: 'border',
		borderRadius: '0',
		bg: 'transparent',
	},
	soft: {
		...baseStyle,
		borderTop: '1px solid',
		borderColor: 'border',
		borderRadius: '0',
		bg: 'transparent',
	},
	gradient: {
		...baseStyle,
		borderTop: '1px solid',
		borderColor: 'border',
		borderRadius: '0',
		bg: 'surface',
	},
	elevated: {
		...baseStyle,
		borderTop: '1px solid',
		borderColor: 'border',
		borderRadius: '0',
		bg: 'transparent',
	},
} as const;
