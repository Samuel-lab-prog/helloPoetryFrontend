import { MarkdownRenderer } from '@BaseComponents';
import { Box } from '@chakra-ui/react';

interface PoemContentProps {
	content: string;
}

export function PoemContent({ content }: PoemContentProps) {
	return (
		<Box
			textStyle='poem'
			fontSize={{ base: '1.1rem', md: '1.2rem' }}
			lineHeight={{ base: '1.9', md: '2' }}
			letterSpacing='0.01em'
			whiteSpace='pre-wrap'
			textAlign='left'
			w='full'
			pb={{ base: 12, md: 14 }}
		>
			<MarkdownRenderer content={content} />
		</Box>
	);
}
