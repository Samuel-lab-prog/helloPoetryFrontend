import type { ModeratePoemBody, ModerationPoem } from '@Api/moderation/types';
import { MarkdownRenderer, Surface } from '@BaseComponents';
import {
	Badge,
	Box,
	Button,
	Flex,
	Heading,
	HStack,
	IconButton,
	Link,
	Text,
	Textarea,
	VStack,
	Wrap,
	WrapItem,
} from '@chakra-ui/react';
import { PoemAudioPlayer } from '@features/poems/public/components/PoemAudioPlayer';
import { Tag } from '@features/poems/public/components/PoemTag';
import { getModerationColors } from '@root/core/themes/moderationColors';
import { formatDate, translateModerationStatus, translateVisibility } from '@Utils';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router-dom';

const moderationActionTones = {
	approve: {
		bg: 'rgba(113, 151, 122, 0.16)',
		color: 'text',
		borderColor: 'rgba(165, 193, 170, 0.36)',
		_hover: { bg: 'rgba(113, 151, 122, 0.23)' },
		_active: { bg: 'rgba(113, 151, 122, 0.29)' },
	},
	reject: {
		bg: 'rgba(183, 109, 134, 0.17)',
		color: 'text',
		borderColor: 'rgba(231, 160, 185, 0.38)',
		_hover: { bg: 'rgba(183, 109, 134, 0.25)' },
		_active: { bg: 'rgba(183, 109, 134, 0.32)' },
	},
} as const;

export function ModerationPoemCard({
	poem,
	isPending,
	isRemoving = false,
	onModerate,
}: {
	poem: ModerationPoem;
	isPending: boolean;
	isRemoving?: boolean;
	onModerate: (
		poemId: number,
		status: ModeratePoemBody['moderationStatus'],
		reason?: string,
	) => void;
}) {
	const [expanded, setExpanded] = useState(false);
	const [showRejectForm, setShowRejectForm] = useState(false);
	const [rejectionReason, setRejectionReason] = useState('');
	const createdAt = formatDate(poem.createdAt, undefined, 'en-US');
	const statusColors = getModerationColors(poem.moderationStatus);

	function getPreviewText(poem: ModerationPoem) {
		if (poem.excerpt && poem.excerpt.trim().length > 0) return poem.excerpt;
		const content = poem.content?.trim() ?? '';
		if (!content) return 'No content.';
		return content.length > 180 ? `${content.slice(0, 180)}...` : content;
	}
	return (
		<Surface
			variant='elevated'
			display='grid'
			gridTemplateRows={isRemoving ? '0fr' : '1fr'}
			overflow='hidden'
			{...(isRemoving ? { py: 0 } : {})}
			opacity={isRemoving ? 0 : 1}
			transform={isRemoving ? 'translateY(-6px)' : 'translateY(0)'}
			pointerEvents={isRemoving ? 'none' : 'auto'}
			transition='grid-template-rows 0.22s ease, padding 0.22s ease, opacity 0.18s ease, transform 0.22s ease'
			animationName='slide-from-bottom, fade-in'
			animationDuration='320ms'
			animationTimingFunction='ease-out'
			animationFillMode='backwards'
		>
			<VStack align='stretch' gap={4} minH={0}>
				<VStack align='start' gap={1}>
					<Heading as='h2' textStyle='h4'>
						{poem.title}
					</Heading>
					<Text textStyle='small' color='pink.100'>
						<Link asChild color='pink.200' _hover={{ color: 'pink.50' }}>
							<NavLink to={`/authors/${poem.author.id}`}>
								{poem.author.name} (@{poem.author.nickname})
							</NavLink>
						</Link>
					</Text>
					<Text textStyle='smaller' color='pink.200' fontStyle='italic'>
						Created on {createdAt}
					</Text>
				</VStack>

				<Wrap spaceX={0}>
					<WrapItem>
						<Badge
							color={statusColors.text}
							bg={statusColors.surface}
							borderColor={statusColors.border}
							variant='outline'
						>
							{translateModerationStatus(poem.moderationStatus)}
						</Badge>
					</WrapItem>
					<WrapItem>
						<Badge colorPalette='pink' variant='subtle'>
							{translateVisibility(poem.visibility)}
						</Badge>
					</WrapItem>
				</Wrap>

				{poem.tags?.length ? (
					<HStack gap={1} wrap='wrap'>
						{poem.tags.map((tag) => (
							<Tag key={tag.id}>{tag.name}</Tag>
						))}
					</HStack>
				) : null}

				<VStack align='stretch' gap={2}>
					<Text textStyle='label' color='pink.200'>
						Summary
					</Text>
					<Text textStyle='small' color='pink.100'>
						{getPreviewText(poem)}
					</Text>
					<IconButton
						aria-label={expanded ? 'Hide full text' : 'Show full text'}
						size='sm'
						variant='outlineSurface'
						colorPalette='gray'
						alignSelf='flex-start'
						disabled={isRemoving}
						onClick={() => setExpanded((value) => !value)}
					>
						{expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
					</IconButton>
					{expanded ? (
						<VStack
							align='stretch'
							gap={2}
							pt={2}
							borderTop='1px solid'
							borderColor='border'
							w='full'
						>
							<Text textStyle='label' color='pink.200'>
								Full text
							</Text>
							<Box w='full' whiteSpace='pre-wrap' wordBreak='break-word'>
								<MarkdownRenderer content={poem.content} />
							</Box>
						</VStack>
					) : null}
					{showRejectForm ? (
						<VStack
							align='stretch'
							gap={3}
							pt={4}
							mt={2}
							borderTop='1px solid'
							borderColor='border'
						>
							<Text textStyle='label' color='pink.200'>
								Confirm rejection
							</Text>
							<Text textStyle='smaller' color='pink.100'>
								This action will reject the poem after you provide a reason.
							</Text>
							<Text textStyle='label' color='pink.200'>
								Rejection reason
							</Text>
							<Textarea
								value={rejectionReason}
								onChange={(event) => setRejectionReason(event.target.value)}
								placeholder='Explain why this poem is being rejected'
								textStyle='small'
								bg='rgba(255, 255, 255, 0.03)'
								borderColor='border'
								_hover={{ borderColor: 'borderHover' }}
								_focusVisible={{
									borderColor: 'pink.300',
									boxShadow: '0 0 0 5px rgba(231, 160, 185, 0.25)',
								}}
								minH='96px'
							/>
							<Text textStyle='smaller' color='pink.300'>
								At least 10 characters.
							</Text>
							<HStack gap={2} flexWrap='wrap' pt={1}>
								<Button
									size='sm'
									variant='outlineSurface'
									colorPalette='gray'
									disabled={isPending}
									onClick={() => {
										setShowRejectForm(false);
										setRejectionReason('');
									}}
								>
									Cancel
								</Button>
								<Button
									size='sm'
									variant='solid'
									{...moderationActionTones.reject}
									loading={isPending}
									disabled={isRemoving || rejectionReason.trim().length < 10}
									onClick={() => {
										onModerate(poem.id, 'rejected', rejectionReason.trim());
										setShowRejectForm(false);
										setRejectionReason('');
									}}
								>
									Confirm rejection
								</Button>
							</HStack>
						</VStack>
					) : null}
				</VStack>

				{poem.audioUrl ? (
					<VStack align='stretch' gap={2} pt={2} borderTop='1px solid' borderColor='border'>
						<Text textStyle='label' color='pink.200'>
							Audio
						</Text>
						<PoemAudioPlayer src={poem.audioUrl} title='Poem Audio' />
					</VStack>
				) : null}

				<Flex justify='flex-end' w='full'>
					<HStack gap={2} flexWrap='wrap' justify='flex-end'>
						{showRejectForm ? (
							<Button
								size='sm'
								variant='outlineSurface'
								colorPalette='gray'
								disabled={isRemoving}
								onClick={() => setShowRejectForm(false)}
							>
								Back to actions
							</Button>
						) : (
							<>
								<Button
									size='sm'
									variant='solid'
									{...moderationActionTones.approve}
									loading={isPending}
									disabled={isRemoving}
									onClick={() => onModerate(poem.id, 'approved')}
								>
									Approve
								</Button>
								<Button
									size='sm'
									variant='solid'
									{...moderationActionTones.reject}
									loading={isPending}
									disabled={isRemoving}
									onClick={() => setShowRejectForm(true)}
								>
									Reject
								</Button>
							</>
						)}
					</HStack>
				</Flex>
			</VStack>
		</Surface>
	);
}
