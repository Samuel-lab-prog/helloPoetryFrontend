import { Box, Flex, Text } from '@chakra-ui/react';
import { Info } from 'lucide-react';

export function HostingNotice() {
	if (import.meta.env.VITE_SHOW_HOSTING_NOTICE === 'false') return null;

	return (
		<Box px={4} pt={3}>
			<Flex
				as='aside'
				aria-label='Hosting notice'
				align='start'
				gap={3}
				p={3}
				border='1px solid'
				borderColor='border'
				borderRadius='lg'
				bg='surface'
			>
				<Box color='pink.200' flexShrink={0}>
					<Info size={18} aria-hidden='true' />
				</Box>
				<Text fontSize='sm' color='muted'>
					This project uses free hosting. The first request may take a little longer while the
					server or database wakes up.
				</Text>
			</Flex>
		</Box>
	);
}
