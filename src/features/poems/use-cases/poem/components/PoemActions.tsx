import { Button, Flex } from '@chakra-ui/react';
import { keyframes } from '@emotion/react';
import { Bookmark, BookmarkCheck, Heart } from 'lucide-react';
import { memo } from 'react';

const likePulse = keyframes`
	0% { transform: scale(1); }
	50% { transform: scale(1.06); }
	100% { transform: scale(1); }
`;

type PoemActionsProps = {
	authClientId: number;
	isAuthor: boolean;
	likedPoem: boolean;
	isSaved: boolean;
	isUpdatingLike: boolean;
	isSavingPoem: boolean;
	onToggleLike: () => Promise<void>;
	onToggleSave: () => Promise<void>;
};

export const PoemActions = memo(function PoemActions({
	authClientId,
	isAuthor,
	likedPoem,
	isSaved,
	isUpdatingLike,
	isSavingPoem,
	onToggleLike,
	onToggleSave,
}: PoemActionsProps) {
	if (authClientId <= 0) return null;

	return (
		<Flex gap={2} w='auto' direction='row' align='center'>
			<Button
				aria-label={likedPoem ? 'Unlike poem' : 'Like poem'}
				size='sm'
				px={{ base: 2.5, md: 3.5 }}
				variant='surface'
				color='muted'
				colorPalette={likedPoem ? 'pink' : 'gray'}
				minW='auto'
				disabled={isUpdatingLike}
				borderColor={likedPoem ? 'pink.400' : 'border'}
				_hover={{
					bg: 'elevated',
					color: 'pink.200',
					...(likedPoem ? { transform: 'translateY(-1px)' } : {}),
				}}
				_active={{ bg: 'surface', ...(likedPoem ? { transform: 'scale(0.98)' } : {}) }}
				animation={likedPoem ? `${likePulse} 220ms ease` : undefined}
				onClick={() => {
					if (isUpdatingLike) return;
					void onToggleLike();
				}}
			>
				<Heart size={16} fill={likedPoem ? 'currentColor' : 'none'} />
				{likedPoem ? 'Liked' : 'Like'}
			</Button>
			{!isAuthor && (
				<Button
					aria-label={isSaved ? 'Remove from saved' : 'Save poem'}
					size='sm'
					px={{ base: 2.5, md: 3.5 }}
					variant='surface'
					color={isSaved ? 'pink.200' : 'muted'}
					minW='auto'
					_hover={{ bg: 'elevated', color: 'pink.200' }}
					_active={{ bg: 'surface' }}
					disabled={isSavingPoem}
					onClick={() => {
						if (isSavingPoem) return;
						void onToggleSave();
					}}
				>
					{isSaved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
					{isSaved ? 'Saved' : 'Save'}
				</Button>
			)}
		</Flex>
	);
});
