import { AsyncState, ErrorStateCard } from '@BaseComponents';
import { Flex } from '@chakra-ui/react';

import { PoemCard } from '../../public/components/PoemCard';
import type { PoemPreviewType } from '../../public/types';
import { PoemGrid } from './PoemGrid';

type PoemsGridProps = {
	poems: PoemPreviewType[];
	isLoading: boolean;
	isError: boolean;
};

export function PoemsGrid({ poems, isLoading, isError }: PoemsGridProps) {
	return (
		<Flex as='section' w='full' direction='column' gap={4}>
			<AsyncState
				isError={isError}
				isEmpty={poems.length === 0 && !isLoading}
				isLoading={isLoading}
				errorElement={
					<ErrorStateCard
						eyebrow='POEMS UNAVAILABLE'
						title='We could not load poems right now.'
						description='Nothing was lost. Please try again in a moment, or refresh the page to reconnect.'
						actionLabel='Refresh poems'
						onAction={() => window.location.reload()}
					/>
				}
			>
				<PoemGrid>
					{poems.map((poem) => (
						<PoemCard key={poem.id} poem={poem} />
					))}
				</PoemGrid>
			</AsyncState>
		</Flex>
	);
}
