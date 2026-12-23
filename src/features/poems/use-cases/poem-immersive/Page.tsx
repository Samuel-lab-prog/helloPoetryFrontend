import { Box, Flex, Text } from '@chakra-ui/react';
import { useMemo } from 'react';
import { useParams } from 'react-router-dom';

import { usePoem } from '../../internal/hooks/usePoem';
import { PoemBackLink } from './components/PoemBackLink';
import { PoemContentCard } from './components/PoemContentCard';
import { parsePoemId, useDedicationUsers } from './utils/utils';

export function PoemImmersivePage() {
	const { id } = useParams<{ id: string }>();
	const poemId = useMemo(() => parsePoemId(id), [id]);
	const { poem, isError, isLoading, error } = usePoem(poemId);
	const dedicationUsers = useDedicationUsers(poem);

	if (poemId <= 0) {
		return (
			<Flex
				as='main'
				layerStyle='mainPadded'
				direction='column'
				align='center'
				justify='center'
				minH='100dvh'
				w='full'
				bg='background'
				color='pink.50'
			>
				<Text textStyle='body'>Invalid poem ID.</Text>
			</Flex>
		);
	}

	return (
		<Flex
			as='main'
			layerStyle='mainPadded'
			direction='column'
			align='center'
			minH='100dvh'
			w='full'
			bg='background'
			color='pink.50'
		>
			<Box w='full' maxW='3xl' mx='auto' px={{ base: 2, sm: 4, md: 8 }} py={{ base: 3, md: 8 }}>
				<PoemBackLink poemId={poemId} poemSlug={poem?.slug} />
				<PoemContentCard
					poem={poem}
					isLoading={isLoading}
					isError={!!isError}
					error={error}
					dedicationUsers={dedicationUsers}
				/>
			</Box>
		</Flex>
	);
}
