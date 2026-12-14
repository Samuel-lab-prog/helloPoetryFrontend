import { AsyncState, Surface } from '@BaseComponents';
import { Box, Flex, Heading, Link, Text } from '@chakra-ui/react';
import type { PoemPreviewType } from '@features/poems/public/types';
import { formatRelativeTime } from '@Utils';
import { NavLink } from 'react-router-dom';

import { LoadingAuthorPoemsSkeletons } from './skeletons/LoadingAuthorPoemsSkeletons';

type AuthorPoemsSectionProps = {
	poems: PoemPreviewType[];
	isLoading: boolean;
	isError: boolean;
};

export function AuthorPoemsSection({ poems, isLoading, isError }: AuthorPoemsSectionProps) {
	return (
		<>
			<Surface variant='panel' p={{ base: 4, md: 5 }}>
				<Flex align='center' justify='space-between' gap={2} mb={4} wrap='wrap'>
					<Heading
						as='h2'
						textStyle='editorialHeading'
						fontSize={{ base: '1.25rem', md: '1.5rem' }}
					>
						Author poems
					</Heading>
					<Text textStyle='smaller' color='pink.200'>
						{poems.length} {poems.length === 1 ? 'poem' : 'poems'}
					</Text>
				</Flex>

				<AsyncState
					isLoading={isLoading}
					isError={isError}
					isEmpty={poems.length === 0}
					loadingElement={LoadingAuthorPoemsSkeletons}
					errorElement={
						<Flex
							p={4}
							border='1px solid'
							borderColor='purple.700'
							borderRadius='xl'
							bg='rgba(255, 255, 255, 0.02)'
						>
							<Text textStyle='smaller'>Error loading poems.</Text>
						</Flex>
					}
					emptyElement={
						<Flex
							p={4}
							border='1px solid'
							borderColor='purple.700'
							borderRadius='xl'
							bg='rgba(255, 255, 255, 0.02)'
						>
							<Text textStyle='smaller'>No poems published yet.</Text>
						</Flex>
					}
				>
					<Flex direction='column' gap={2}>
						{poems.map((poem, index) => (
							<Box key={poem.id} w='full'>
								<Link
									asChild
									_hover={{ textDecoration: 'none' }}
									_focusVisible={{ boxShadow: 'none' }}
									display='block'
									w='full'
								>
									<NavLink to={`/poems/${poem.slug}/${poem.id}`}>
										<Box
											borderBottom='1px solid'
											borderColor='purple.700'
											w='full'
											py={3}
											transition='background 0.2s ease, border-color 0.2s ease'
											_hover={{
												bg: 'rgba(255, 255, 255, 0.03)',
												borderColor: 'purple.500',
											}}
											_focusVisible={{
												outline: 'none',
												boxShadow: '0 0 0 2px rgba(255, 143, 189, 0.35)',
												bg: 'rgba(255, 255, 255, 0.04)',
											}}
											animationName='slide-from-bottom, fade-in'
											animationDuration='320ms'
											animationTimingFunction='ease-out'
											animationFillMode='backwards'
											animationDelay={`${30 + index * 30}ms`}
										>
											<Flex align='center' justify='space-between' gap={3}>
												<Flex direction='column' minW={0} gap={1}>
													<Text
														fontFamily='Lora, Georgia, serif'
														fontSize={{ base: '1.25rem', md: '2rem' }}
														lineHeight='1.2'
														color='text'
														truncate
													>
														{poem.title}
													</Text>
													{poem.createdAt && (
														<Text textStyle='smaller' color='pink.200'>
															{formatRelativeTime(poem.createdAt)}
														</Text>
													)}
												</Flex>
											</Flex>
										</Box>
									</NavLink>
								</Link>
							</Box>
						))}
					</Flex>
				</AsyncState>
			</Surface>
		</>
	);
}
