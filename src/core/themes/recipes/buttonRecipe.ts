import { defineRecipe } from '@chakra-ui/react';

export const buttonRecipe = defineRecipe({
	base: {
		display: 'inline-flex',
		alignItems: 'center',
		justifyContent: 'center',
		gap: '2',
		fontWeight: 'semibold',
		borderRadius: 'md',
		border: '1px solid transparent',
		userSelect: 'none',
		transform: 'translateY(0)',
		transition:
			'transform 0.16s ease, border-color 0.16s ease, background-color 0.16s ease, color 0.16s ease',
		_focusVisible: {
			outline: '2px solid {colors.pink.200}',
			outlineOffset: '3px',
			boxShadow: 'none',
		},
		_disabled: {
			opacity: '0.55',
			cursor: 'not-allowed',
			boxShadow: 'none',
			transform: 'translateY(0)',
			filter: 'saturate(0.75)',
		},
	},
	variants: {
		size: {
			sm: {
				h: '8',
				minW: '8',
				px: '3',
				fontSize: 'xs',
			},
			md: {
				h: '10',
				minW: '10',
				px: '4',
				fontSize: 'sm',
			},
			lg: {
				h: '12',
				minW: '12',
				px: '6',
				fontSize: 'md',
			},
		},
		variant: {
			surface: {
				color: 'text',
				borderColor: 'border',
				background: 'elevated',
				_hover: {
					background: 'elevated',
					borderColor: 'borderHover',
				},
				_active: {
					background: 'surface',
				},
			},
			solidAccent: {
				bg: 'accent',
				color: 'background',
				borderColor: 'accent',
				boxShadow: '0 4px 14px rgba(0, 0, 0, 0.18)',
				_hover: {
					bg: 'pink.300',
					boxShadow: '0 8px 20px rgba(0, 0, 0, 0.2)',
					transform: 'translateY(-1px)',
				},
				_active: {
					bg: 'pink.400',
					transform: 'translateY(1px) scale(0.99)',
					boxShadow: '0 2px 10px rgba(0, 0, 0, 0.2)',
				},
			},
			solidPink: {
				bg: 'pink.200',
				color: 'background',
				borderColor: 'pink.200',
				_hover: {
					bg: 'pink.300',
					borderColor: 'pink.300',
				},
				_active: {
					bg: 'pink.400',
					borderColor: 'pink.400',
					boxShadow: '0 2px 10px rgba(0, 0, 0, 0.18)',
				},
			},
			outlineSurface: {
				bg: 'transparent',
				color: 'muted',
				borderColor: 'borderHover',
				_hover: {
					bg: 'elevated',
					color: 'pink.200',
					borderColor: 'pink.400',
					transform: 'translateY(-1px)',
				},
				_active: {
					bg: 'surface',
					transform: 'translateY(1px) scale(0.99)',
				},
			},
			ghostPink: {
				bg: 'transparent',
				color: 'pink.300',
				borderColor: 'transparent',
				_hover: {
					bg: 'elevated',
					color: 'pink.200',
					borderColor: 'border',
					transform: 'translateY(-1px)',
				},
				_active: {
					bg: 'surface',
					transform: 'translateY(1px) scale(0.99)',
				},
			},
			danger: {
				bg: 'red.500',
				color: 'background',
				borderColor: 'red.500',
				boxShadow: '0 4px 14px rgba(239, 68, 68, 0.25)',
				_hover: {
					bg: 'red.400',
					color: 'background',
					boxShadow: '0 8px 20px rgba(239, 68, 68, 0.32)',
					transform: 'translateY(-1px)',
				},
				_active: {
					bg: 'red.500',
					color: 'background',
					filter: 'brightness(0.92)',
					transform: 'translateY(1px) scale(0.99)',
					boxShadow: '0 2px 10px rgba(239, 68, 68, 0.3)',
				},
			},
		},
	},
	defaultVariants: {
		size: 'md',
		variant: 'surface',
	},
});
