import { Heading, Text, VStack } from '@chakra-ui/react';

type HomeHeaderProps = {
	title?: string;
	subtitle: string;
};

export function HomeHeader({ title, subtitle }: HomeHeaderProps) {
	return (
		<VStack align='start' gap={1}>
			{title ? (
				<Heading as='h1' textStyle='h1'>
					{title}
				</Heading>
			) : null}
			<Text textStyle='body' color='muted'>
				{subtitle}
			</Text>
		</VStack>
	);
}
