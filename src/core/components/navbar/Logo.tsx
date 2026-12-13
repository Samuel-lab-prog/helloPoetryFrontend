import { Link, Text } from '@chakra-ui/react';
import { NavLink } from 'react-router-dom';

export function Logo() {
	return (
		<Link asChild _hover={{ textDecoration: 'none', opacity: 0.8 }}>
			<NavLink to='/' aria-label='HelloPoetry home'>
				<Text
					color='text'
					fontFamily="'Lora', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
					fontWeight='400'
					lineHeight='short'
					fontSize={{ base: 'md', sm: 'lg', md: 'xl' }}
					letterSpacing={{ base: '-0.035em', md: '-0.04em' }}
				>
					Hello
					<Text as='span' color='pink.200' fontWeight='500'>
						Poetry
					</Text>
				</Text>
			</NavLink>
		</Link>
	);
}
