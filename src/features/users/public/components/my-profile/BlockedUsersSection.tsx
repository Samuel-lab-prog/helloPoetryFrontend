import { users } from '@Api/users/endpoints';
import { userKeys } from '@Api/users/keys';
import { Button, Flex, Heading, Link, Text } from '@chakra-ui/react';
import { useQuery } from '@tanstack/react-query';
import { NavLink } from 'react-router-dom';

type BlockedUsersSectionProps = {
	blockedUserIds: number[];
	isUnblocking: (userId: number) => boolean;
	onUnblock: (userId: number) => void;
	errorMessage?: string;
};

function BlockedUserRow({
	userId,
	isUnblocking,
	onUnblock,
}: {
	userId: number;
	isUnblocking: boolean;
	onUnblock: () => void;
}) {
	const { data } = useQuery({
		queryKey: userKeys.profile(String(userId)),
		queryFn: () => users.getProfile.query(String(userId)).queryFn(),
	});
	const label = data ? `@${data.nickname}` : `User #${userId}`;

	return (
		<Flex align='center' justify='space-between' gap={3}>
			<Link asChild minW={0} truncate>
				<NavLink to={`/authors/${userId}`} aria-label={`Open profile for ${label}`}>
					{label}
				</NavLink>
			</Link>
			<Button size='xs' variant='subtle' loading={isUnblocking} onClick={onUnblock}>
				Unblock
			</Button>
		</Flex>
	);
}

export function BlockedUsersSection({
	blockedUserIds,
	isUnblocking,
	onUnblock,
	errorMessage,
}: BlockedUsersSectionProps) {
	return (
		<Flex as='section' direction='column' gap={3} p={4} borderWidth='1px' borderRadius='lg'>
			<Heading as='h2' textStyle='h5'>
				Blocked users
			</Heading>
			{blockedUserIds.length === 0 ? (
				<Text textStyle='smaller'>You have not blocked anyone.</Text>
			) : (
				blockedUserIds.map((userId) => (
					<BlockedUserRow
						key={userId}
						userId={userId}
						isUnblocking={isUnblocking(userId)}
						onUnblock={() => onUnblock(userId)}
					/>
				))
			)}
			{errorMessage && (
				<Text role='alert' color='red.600' textStyle='smaller'>
					{errorMessage}
				</Text>
			)}
		</Flex>
	);
}
