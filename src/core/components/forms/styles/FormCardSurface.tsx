import { Flex, type FlexProps } from '@chakra-ui/react';

export function FormCard(props: FlexProps) {
	return (
		<Flex
			direction='column'
			align='center'
			gap={3}
			p={0}
			w='full'
			maxW='md'
			border='0'
			borderRadius='0'
			bg='transparent'
			{...props}
		/>
	);
}
