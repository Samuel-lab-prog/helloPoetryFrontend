import { Box, type BoxProps } from '@chakra-ui/react';

interface FieldContainerProps extends BoxProps {
	delay?: number;
	hasError?: boolean;
}

export function FieldContainer({
	children,
	delay = 0,
	hasError = false,
	...props
}: FieldContainerProps) {
	return (
		<Box
			w='full'
			p={0}
			border='0'
			bg={hasError ? 'rgba(248, 113, 113, 0.08)' : 'transparent'}
			borderRadius='0'
			transition='border-color 0.22s ease, background-color 0.22s ease, box-shadow 0.22s ease'
			animationName='slide-from-bottom, fade-in'
			animationDuration='380ms'
			animationTimingFunction='ease-out'
			animationFillMode='backwards'
			animationDelay={`${delay}ms`}
			{...props}
		>
			{children}
		</Box>
	);
}
