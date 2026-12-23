import { AsyncState, ErrorStateCard } from '@BaseComponents';
import { Box, Text } from '@chakra-ui/react';
import { isBannedAccessError } from '@features/auth/public';
import { LoadingPoemSkeleton } from '@features/poems/public/components/LoadingPoemSkeleton';

import { getPoemErrorInfo } from '../../../internal/utils/getPoemErrorInfo';
import { type DedicationUser, type Poem } from '../utils/types';
import { PoemContent } from './PoemContent';
import { PoemDedication } from './PoemDedication';
import { PoemHeader } from './PoemHeader';

interface PoemContentCardProps {
	poem: Poem | null | undefined;
	isLoading: boolean;
	isError: boolean;
	error?: unknown;
	dedicationUsers: DedicationUser[];
}

export function PoemContentCard({
	poem,
	isLoading,
	isError,
	error,
	dedicationUsers,
}: PoemContentCardProps) {
	const poemErrorInfo = getPoemErrorInfo(error);
	const isBannedPoemError = isBannedAccessError(error);

	return (
		<AsyncState
			isLoading={isLoading}
			isError={isError}
			isEmpty={!poem}
			emptyElement={<Text textStyle='small'>Poem not found.</Text>}
			errorElement={
				<ErrorStateCard
					eyebrow={poemErrorInfo.eyebrow}
					title={poemErrorInfo.title}
					description={poemErrorInfo.description}
					actionLabel={isBannedPoemError ? undefined : 'Refresh poem'}
					onAction={isBannedPoemError ? undefined : () => window.location.reload()}
				/>
			}
			loadingElement={<LoadingPoemSkeleton variant='immersive' />}
		>
			{poem && (
				<Box w='full'>
					<PoemHeader title={poem.title} authorName={poem.author.name} />
					<Box
						bg='transparent'
						borderTop='1px solid'
						borderColor='border'
						borderRadius='0'
						pt={{ base: 5, md: 8 }}
						display='flex'
						justifyContent='flex-start'
						position='relative'
						w='full'
					>
						<PoemContent content={poem.content} />
						<PoemDedication dedicationUsers={dedicationUsers} />
					</Box>
				</Box>
			)}
		</AsyncState>
	);
}
