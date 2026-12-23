import { Box, Button, Flex, Text } from '@chakra-ui/react';
import { useState } from 'react';

const DISMISSED_KEY = 'hosting-notice-dismissed';

function isDismissed() {
	try {
		return localStorage.getItem(DISMISSED_KEY) === 'true';
	} catch {
		return false;
	}
}

export function HostingNotice() {
	const [dismissed, setDismissed] = useState(isDismissed);
	if (dismissed || import.meta.env.VITE_SHOW_HOSTING_NOTICE === 'false') return null;

	function dismiss() {
		setDismissed(true);
		try {
			localStorage.setItem(DISMISSED_KEY, 'true');
		} catch {
			// The notice can still be dismissed for this visit.
		}
	}

	return (
		<Box px={4} pt={3}>
			<Flex
				aria-label='Hosting notice'
				align='start'
				gap={3}
				p={3}
				border='1px solid'
				borderColor='border'
				borderRadius='lg'
				bg='surface'
			>
				<Box flex='1' minW={0}>
					<Text fontWeight='semibold' fontSize='sm' color='pink.200'>
						Hosting notice
					</Text>
					<Text fontSize='sm' color='muted'>
						This project uses free hosting. The first request may take a little longer while the
						server or database wakes up.
					</Text>
				</Box>
				<Button size='xs' variant='ghost' onClick={dismiss} aria-label='Dismiss hosting notice'>
					Close
				</Button>
			</Flex>
		</Box>
	);
}
