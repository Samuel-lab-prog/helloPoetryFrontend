import { Avatar, Flex, Link, Text } from '@chakra-ui/react';
import { memo, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

type PoemAuthorCardProps = {
	author: {
		id: number;
		name: string;
		nickname: string;
		avatarUrl: string | null;
	};
	embedded?: boolean;
	children?: ReactNode;
};

export const PoemAuthorCard = memo(function PoemAuthorCard({
	author,
	embedded = false,
	children,
}: PoemAuthorCardProps) {
	if (embedded) {
		return (
			<Flex mt={3} align='center' gap={2.5} wrap='wrap'>
				<Avatar.Root size='sm'>
					<Avatar.Image src={author.avatarUrl ?? undefined} alt={`${author.name}'s avatar`} />
					<Avatar.Fallback name={author.name} />
				</Avatar.Root>
				<Text textStyle='small' color='muted'>
					By
				</Text>
				<Text textStyle='small' fontWeight='medium'>
					{author.name}
				</Text>
				<Link asChild textStyle='small' color='muted' _hover={{ color: 'text' }}>
					<NavLink to={`/authors/${author.id}`}>@{author.nickname}</NavLink>
				</Link>
				{children}
			</Flex>
		);
	}

	return (
		<Flex
			mt={embedded ? 5 : 6}
			pt={embedded ? 5 : 4}
			px={embedded ? 0 : 4}
			pb={embedded ? 0 : 4}
			gap={3}
			direction='column'
			borderTop={embedded ? '1px solid' : undefined}
			border={embedded ? undefined : '1px solid'}
			borderColor='purple.700'
			borderRadius={embedded ? undefined : 'lg'}
			bg={embedded ? 'transparent' : 'rgba(255, 255, 255, 0.02)'}
		>
			<Flex
				w='fit-content'
				display='inline-flex'
				alignSelf='start'
				gap={2.5}
				align={{ base: 'center', md: 'center' }}
				direction={{ base: 'row', md: 'row' }}
			>
				<Avatar.Root size={{ base: 'lg', md: 'xl' }}>
					<Avatar.Image src={author.avatarUrl ?? undefined} alt={`${author.name}'s avatar`} />
					<Avatar.Fallback name={author.name} />
				</Avatar.Root>

				<Flex direction='column' gap={1} minW={0}>
					<Text textStyle='smaller' color='pink.100'>
						Author
					</Text>
					<Text textStyle='smaller' fontWeight='semibold' wordBreak='break-word'>
						{author.name}
					</Text>
					<Link asChild textStyle='smaller' color='pink.100' _hover={{ color: 'pink.50' }}>
						<NavLink to={`/authors/${author.id}`}>@{author.nickname}</NavLink>
					</Link>
				</Flex>
			</Flex>

			{children && (
				<Flex
					w='full'
					gap={2}
					direction={{ base: 'column', md: 'row' }}
					align={{ base: 'stretch', md: 'center' }}
					justify='space-between'
				>
					{children}
				</Flex>
			)}
		</Flex>
	);
});
