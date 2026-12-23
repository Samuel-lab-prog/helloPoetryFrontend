import { Box, Field, Icon, Input } from '@chakra-ui/react';
import { Search } from 'lucide-react';
import { useEffect } from 'react';

type SearchInputProps = {
	label: string;
	hideLabel?: boolean;
	placeholder?: string;
	value: string;
	onValueChange: (value: string) => void;
	onDebouncedChange?: (value: string) => void;
	debounceMs?: number;
	maxLength?: number;
};

export function SearchInput({
	label,
	hideLabel = false,
	placeholder,
	value,
	onValueChange,
	onDebouncedChange,
	debounceMs = 250,
	maxLength,
}: SearchInputProps) {
	useEffect(() => {
		if (!onDebouncedChange) return undefined;
		const timeoutId = window.setTimeout(() => {
			onDebouncedChange(value);
		}, debounceMs);

		return () => window.clearTimeout(timeoutId);
	}, [debounceMs, onDebouncedChange, value]);

	return (
		<Field.Root>
			{!hideLabel && (
				<Field.Label textStyle='small' fontWeight='medium' color='text'>
					{label}
				</Field.Label>
			)}
			<Box position='relative' w='full'>
				<Icon
					as={Search}
					aria-hidden='true'
					position='absolute'
					left={3}
					top='50%'
					transform='translateY(-50%)'
					boxSize={4}
					color='muted'
					pointerEvents='none'
					zIndex={1}
				/>
				<Input
					aria-label={hideLabel ? label : undefined}
					w='full'
					value={value}
					maxLength={maxLength}
					ps={10}
					pe={3}
					py={2}
					h='10'
					onChange={(event) => onValueChange(event.target.value)}
					placeholder={placeholder}
					textStyle='body'
					_placeholder={{ fontSize: 'sm', color: 'muted', opacity: 1 }}
					transition='all 0.22s ease'
					bg='surface'
					borderColor='border'
					_hover={{
						borderColor: 'borderHover',
						bg: 'elevated',
					}}
					_focusVisible={{
						borderColor: 'pink.300',
						boxShadow: '0 0 0 2px #E7A0B9',
						bg: 'surface',
					}}
					_focus={{
						borderColor: 'pink.300',
						bg: 'surface',
					}}
				/>
			</Box>
		</Field.Root>
	);
}
