import {
	createSystem,
	defaultConfig,
	defineConfig,
	defineGlobalStyles,
	defineSemanticTokens,
	defineTokens,
} from '@chakra-ui/react';

import { animationStyles } from './animationStyles';
import { layerStyles } from './layerStyles';
import { recipes, slotRecipes } from './recipes';
import { textStyles } from './textStyles';

const tokens = defineTokens({
	colors: {
		pink: {
			50: { value: '#F4EAF0' },
			100: { value: '#BAAAB4' },
			200: { value: '#E7A0B9' },
			300: { value: '#D789A4' },
			400: { value: '#B66D86' },
			500: { value: '#8F5B70' },
			600: { value: '#70485B' },
			700: { value: '#533947' },
			800: { value: '#3F303B' },
			900: { value: '#29232B' },
			950: { value: '#201B22' },
		},
		neutral: {
			50: { value: '#F4EAF0' },
			100: { value: '#BAAAB4' },
			200: { value: '#93858F' },
			800: { value: '#29232B' },
			900: { value: '#201B22' },
		},
		red: {
			400: { value: '#f87171' },
			500: { value: '#ef4444' },
		},
	},
});

const semanticTokens = defineSemanticTokens({
	colors: {
		moderation: {
			pending: {
				text: { value: '#EAC381' },
				surface: { value: '#2A241D' },
				border: { value: '#695333' },
			},
			approved: {
				text: { value: '#9AC9AB' },
				surface: { value: '#1D2923' },
				border: { value: '#405B49' },
			},
			rejected: {
				text: { value: '#E8A28F' },
				surface: { value: '#2D221F' },
				border: { value: '#69473C' },
			},
			removed: {
				text: { value: '#F18F9A' },
				surface: { value: '#302025' },
				border: { value: '#75414C' },
			},
		},
		background: {
			value: {
				DEFAULT: '#141216',
				_dark: '#141216',
			},
		},

		border: {
			value: {
				DEFAULT: '#352C35',
				_dark: '#352C35',
			},
		},

		borderHover: {
			value: {
				DEFAULT: '#584F59',
				_dark: '#E7A0B9',
			},
		},

		shadow: {
			value: {
				DEFAULT: '#352C35',
				_dark: '#352C35',
			},
		},

		surface: {
			value: {
				DEFAULT: '#201B22',
				_dark: '#201B22',
			},
		},

		elevated: {
			value: {
				DEFAULT: '#29232B',
				_dark: '#29232B',
			},
		},

		accent: {
			value: {
				base: '#E7A0B9',
				_dark: '#E7A0B9',
			},
		},

		text: {
			value: {
				base: '#F4EAF0',
				_dark: '#F4EAF0',
			},
		},

		muted: {
			value: {
				base: '#BAAAB4',
				_dark: '#BAAAB4',
			},
		},

		error: {
			value: {
				base: '{colors.red.500}',
				_dark: '{colors.red.400}',
			},
		},
	},
});

const globalCss = defineGlobalStyles({
	html: {
		scrollBehavior: 'smooth',
		fontSize: '16px',
	},

	'h1, h2, h3, h4, h5, h6': {
		marginBottom: { base: '0.15em', md: '0.15em', lg: '0.25em', xl: '0.25em', '2xl': '0.25em' },
	},

	body: {
		background: '{colors.background}',
		color: '{colors.text}',
		fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
		display: 'flex',
		margin: '0',
		boxSizing: 'border-box',
		overflow: 'hidden',
		minHeight: '100dvh',
	},

	select: {
		colorScheme: 'dark',
	},

	option: {
		backgroundColor: '{colors.surface}',
		color: '{colors.text}',
	},

	'option:disabled': {
		color: '{colors.muted}',
	},

	'button, input, textarea, select, a[href], [tabindex]:not([tabindex="-1"])': {
		'&:focus-visible': {
			outline: '2px solid #E7A0B9',
			outlineOffset: '3px',
			boxShadow: 'none',
		},
	},

	'#root': {
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'stretch',
		width: '100%',
		height: '100dvh',
		minHeight: '100dvh',
	},

	'*': {
		_motionReduce: {
			animationDuration: '0.01ms',
			animationIterationCount: '1',
			transitionDuration: '0.01ms',
			scrollBehavior: 'auto',
		},
	},
});

const config = defineConfig({
	globalCss,
	theme: {
		tokens,
		semanticTokens,
		layerStyles,
		textStyles,
		animationStyles,
		recipes,
		slotRecipes,
	},
});

export const system = createSystem(defaultConfig, config);
