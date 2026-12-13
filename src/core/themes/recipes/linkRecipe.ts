import { defineRecipe } from '@chakra-ui/react';

export const linkRecipe = defineRecipe({
	base: {
		textDecoration: 'none',
		cursor: 'pointer',
		borderRadius: 'sm',
		outline: 'none',
		transition:
			'color 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, opacity 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease',
		_focusVisible: {
			outline: '2px solid {colors.pink.200}',
			outlineOffset: '3px',
			boxShadow: 'none',
		},
	},
	variants: {
		size: {
			sm: {
				textStyle: 'small',
			},
			md: {
				textStyle: 'body',
			},
		},
		variant: {
			inline: {
				color: 'pink.200',
				textUnderlineOffset: '3px',
				_hover: {
					color: 'pink.100',
					textDecoration: 'underline',
				},
				_active: {
					color: 'pink.50',
				},
			},
			nav: {
				color: 'pink.100',
				w: 'full',
				px: '3',
				py: '2',
				display: 'flex',
				justifyContent: 'flex-start',
				borderRadius: 'md',
				_hover: {
					bg: 'elevated',
					color: 'pink.50',
				},
				_currentPage: {
					fontWeight: '700',
					color: 'pink.50',
					bg: 'elevated',
					boxShadow: 'inset 2px 0 0 {colors.pink.200}',
				},
			},
			navIcon: {
				color: 'pink.100',
				flex: '1',
				minW: '58px',
				textAlign: 'center',
				px: '1',
				py: '2',
				borderRadius: 'md',
				_hover: {
					bg: 'elevated',
					color: 'pink.50',
				},
				_currentPage: {
					fontWeight: '700',
					color: 'pink.50',
					bg: 'rgba(231, 160, 185, 0.12)',
				},
			},
			muted: {
				color: 'pink.100',
				opacity: '0.9',
				_hover: {
					color: 'pink.50',
					opacity: '1',
				},
				_active: {
					color: 'pink.50',
				},
			},
		},
	},
	defaultVariants: {
		size: 'sm',
		variant: 'inline',
	},
});
