import { Badge, Flex, HStack, Icon, Link, Text, VStack } from '@chakra-ui/react';
import { NavLink } from 'react-router-dom';

import { getLinkIcon, type NavbarLink } from './utils';

type NavbarSidebarProps = {
	links: NavbarLink[];
	currentPath: string;
	moderationCount: number;
	onSameRouteClick: () => void;
	onPrefetchRoute?: (to: string) => void;
};

export function NavbarSidebar({
	links,
	currentPath,
	moderationCount,
	onSameRouteClick,
	onPrefetchRoute,
}: NavbarSidebarProps) {
	return (
		<Flex
			as='aside'
			display={{ base: 'none', lg: 'flex' }}
			direction='column'
			justify='space-between'
			w='276px'
			h='100vh'
			alignSelf='flex-start'
			p={4}
			scrollbarGutter='stable'
			bg='background'
			borderRightWidth='1px'
			borderColor='border'
		>
			<Flex direction='column' gap={8}>
				<VStack gap={2} align='stretch' w='full'>
					{links
						.filter(
							(link) =>
								link.to !== '/notifications' && link.to !== '/login' && link.to !== '/register',
						)
						.map((link) => (
							<Link asChild variant='nav' size='md' key={link.label}>
								<NavLink
									to={link.to}
									onClick={() => {
										if (currentPath === link.to) onSameRouteClick();
									}}
									onMouseEnter={() => onPrefetchRoute?.(link.to)}
									onFocus={() => onPrefetchRoute?.(link.to)}
								>
									<HStack gap={2} justify='space-between' w='full'>
										<HStack gap={2}>
											<Icon as={getLinkIcon(link.to)} boxSize={4} />
											<Text fontSize='xl' fontWeight='medium' lineHeight='short'>
												{link.label}
											</Text>
										</HStack>
										{link.to === '/admin/moderation' && moderationCount > 0 && (
											<Badge
												minW='1.25rem'
												h='1.25rem'
												px='1'
												display='inline-flex'
												alignItems='center'
												justifyContent='center'
												borderRadius='full'
												colorPalette='pink'
												variant='solid'
												fontSize='2xs'
											>
												{moderationCount > 9 ? '9+' : moderationCount}
											</Badge>
										)}
									</HStack>
								</NavLink>
							</Link>
						))}
				</VStack>
			</Flex>
		</Flex>
	);
}
