import { Flex, Heading, Text } from '@chakra-ui/react';

export function HomeDiscoveryHeading() {
	return (
		<Flex
			direction={{ base: 'column', sm: 'row' }}
			align={{ base: 'start', sm: 'baseline' }}
			justify='space-between'
			gap={1}
			mb={4}
		>
			<Heading as='h1' textStyle='h2' color='text'>
				Discover poems
			</Heading>
			<Text textStyle='smaller' color='muted'>
				Poems, shared by the community.
			</Text>
		</Flex>
	);
}
