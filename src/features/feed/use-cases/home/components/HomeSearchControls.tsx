import { SearchInput } from '@BaseComponents';
import { Box, Button, Field, Flex, HStack, Input, Text } from '@chakra-ui/react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';

const DEFAULT_ORDER = 'createdAt:desc';

type HomeSearchControlsProps = {
	searchTitle: string;
	queryTitle: string;
	selectedTags: string[];
	order: string;
	isSearching: boolean;
	onTitleChange: (value: string) => void;
	onTitleCommit: (value: string) => void;
	onSetTags: (tags: string[]) => void;
	onSetOrder: (value: string) => void;
	onAddTag: (tag: string) => void;
	onClearFilters: () => void;
};

export function HomeSearchControls({
	searchTitle,
	queryTitle,
	selectedTags,
	order,
	isSearching,
	onTitleChange,
	onTitleCommit,
	onSetTags,
	onSetOrder,
	onAddTag,
	onClearFilters,
}: HomeSearchControlsProps) {
	const [filtersOpen, setFiltersOpen] = useState(false);
	const [tagInput, setTagInput] = useState('');
	const [orderBy, orderDirection] = order.split(':') as ['createdAt' | 'title', 'asc' | 'desc'];
	const canAddTag =
		tagInput.trim().length >= 2 && tagInput.trim().length <= 24 && selectedTags.length < 5;
	const activeFilterCount = selectedTags.length + Number(order !== DEFAULT_ORDER);
	const addTag = () => {
		const nextTag = tagInput.trim();
		if (!canAddTag) return;
		onAddTag(nextTag);
		setTagInput('');
	};

	return (
		<Box>
			<Flex align='end' gap={2} wrap='wrap'>
				<Box flex='1 1 180px' minW={0}>
					<SearchInput
						label='Search poems'
						hideLabel
						value={searchTitle}
						onValueChange={onTitleChange}
						onDebouncedChange={onTitleCommit}
						debounceMs={150}
						maxLength={120}
						placeholder='Search by title'
					/>
				</Box>
				<Button
					type='button'
					size='sm'
					variant='ghostPink'
					aria-label='Search filters'
					aria-expanded={filtersOpen}
					aria-controls='home-search-filters'
					onClick={() => setFiltersOpen((open) => !open)}
					h='10'
					flexShrink={0}
					ml='auto'
					borderWidth='1px'
					borderColor='border'
					px={3}
					gap={2}
					color='muted'
					_hover={{ bg: 'elevated', color: 'text' }}
					_active={{ bg: 'surface' }}
				>
					<SlidersHorizontal size={16} aria-hidden='true' />
					<Text as='span' textStyle='small'>
						Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
					</Text>
					<ChevronDown
						size={14}
						aria-hidden='true'
						style={{
							transform: filtersOpen ? 'rotate(180deg)' : undefined,
						}}
					/>
				</Button>
			</Flex>
			<Box id='home-search-filters' mt={2} hidden={!filtersOpen}>
				<Flex gap={3} align='start' direction={{ base: 'column', sm: 'row' }}>
					<Field.Root flex='1' minW={0} w='full'>
						<Field.Label textStyle='small' htmlFor='poem-tag-filter'>
							Tags (up to 5)
						</Field.Label>
						<HStack mt={1} gap={2}>
							<Input
								id='poem-tag-filter'
								textStyle='body'
								value={tagInput}
								onChange={(event) => setTagInput(event.target.value)}
								onKeyDown={(event) => {
									if (event.key === 'Enter') {
										event.preventDefault();
										addTag();
									}
								}}
								placeholder='Enter tag'
								px={3}
								py={2}
								disabled={selectedTags.length >= 5}
								maxLength={24}
								minW={0}
								flex='1'
								h='10'
								bg='surface'
								borderColor='border'
								transition='all 0.22s ease'
								_placeholder={{ fontSize: 'sm', color: 'muted', opacity: 1 }}
								_hover={{ borderColor: 'borderHover', bg: 'elevated' }}
								_focusVisible={{
									borderColor: 'pink.300',
									boxShadow: '0 0 0 2px #E7A0B9',
									bg: 'surface',
								}}
								_focus={{ borderColor: 'pink.300', bg: 'surface' }}
							/>
							<Button
								size='sm'
								variant='subtle'
								colorPalette='pink'
								flexShrink={0}
								h='10'
								onClick={addTag}
								disabled={!canAddTag}
							>
								Add tag
							</Button>
						</HStack>
						<Text textStyle='smaller' color='muted' mt={1}>
							Match any selected tag.
						</Text>
					</Field.Root>
					<Field.Root w={{ base: 'full', sm: '148px' }} flexShrink={0}>
						<Field.Label textStyle='small' color='muted' htmlFor='poem-sort'>
							Sort results
						</Field.Label>
						<select
							id='poem-sort'
							value={order}
							onChange={(event) => onSetOrder(event.currentTarget.value)}
							style={{
								width: '100%',
								minHeight: '40px',
								marginTop: '4px',
								padding: '8px 10px',
								fontSize: '16px',
								lineHeight: '1.25',
								fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
								color: 'var(--chakra-colors-text)',
								background: 'var(--chakra-colors-surface)',
								border: '1px solid var(--chakra-colors-border)',
								borderRadius: 'var(--chakra-radii-sm)',
							}}
						>
							<option value='createdAt:desc'>Newest</option>
							<option value='createdAt:asc'>Oldest</option>
							<option value='title:asc'>Title A–Z</option>
							<option value='title:desc'>Title Z–A</option>
						</select>
					</Field.Root>
				</Flex>
			</Box>
			{(queryTitle || selectedTags.length > 0 || order !== DEFAULT_ORDER) && (
				<Flex mt={3} gap={2} wrap='wrap' role='group' aria-label='Active search filters'>
					{queryTitle && (
						<Button
							size='xs'
							maxW='full'
							h='auto'
							whiteSpace='normal'
							wordBreak='break-word'
							variant='subtle'
							colorPalette='pink'
							onClick={() => {
								onTitleChange('');
								onTitleCommit('');
							}}
							aria-label='Remove title filter'
						>
							Title: {queryTitle} ×
						</Button>
					)}
					{selectedTags.map((tag) => (
						<Button
							key={tag}
							size='xs'
							variant='subtle'
							colorPalette='pink'
							onClick={() => onSetTags(selectedTags.filter((item) => item !== tag))}
							aria-label={`Remove tag ${tag}`}
						>
							#{tag} ×
						</Button>
					))}
					{order !== DEFAULT_ORDER && (
						<Button
							size='xs'
							variant='subtle'
							colorPalette='pink'
							onClick={() => onSetOrder(DEFAULT_ORDER)}
							aria-label='Reset sort order'
						>
							Sort:{' '}
							{orderBy === 'title'
								? orderDirection === 'asc'
									? 'Title A–Z'
									: 'Title Z–A'
								: 'Oldest'}{' '}
							×
						</Button>
					)}
				</Flex>
			)}
			{isSearching && (
				<Button
					mt={2}
					size='xs'
					variant='ghostPink'
					w='fit-content'
					onClick={() => {
						setTagInput('');
						onClearFilters();
					}}
				>
					Clear all filters
				</Button>
			)}
		</Box>
	);
}
