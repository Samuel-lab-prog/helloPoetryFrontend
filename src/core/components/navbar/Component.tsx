/* eslint-disable max-lines-per-function */
import { Avatar, Badge, Flex, Icon, Link, Text, useBreakpointValue } from '@chakra-ui/react';
import { Bell, LogIn, UserPlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';

import { NavbarBottomNav } from './BottomNav';
import { Logo } from './Logo';
import { NavbarSidebar } from './Sidebar';
import type { NavbarLink } from './utils';

type NavbarProps = {
	links: NavbarLink[];
	isAuthenticated: boolean;
	canUseAuthenticatedShortcuts: boolean;
	unreadCount: number;
	profile?: { avatarUrl: string | null; name: string; nickname: string };
	moderationPendingCount: number;
	onPrefetchRoute?: (to: string) => void;
};

export function Navbar({
	links,
	isAuthenticated,
	canUseAuthenticatedShortcuts,
	unreadCount,
	profile,
	moderationPendingCount,
	onPrefetchRoute,
}: NavbarProps) {
	const location = useLocation();
	const contentRef = useRef<HTMLDivElement | null>(null);
	const [navHidden, setNavHidden] = useState(false);
	const lastScrollRef = useRef({ top: 0, time: 0 });
	const rafRef = useRef<number | null>(null);
	const lastToggleRef = useRef(0);
	const isMobile = useBreakpointValue({ base: true, lg: false }) ?? true;
	const profileDisplayName = profile?.name ?? profile?.nickname ?? 'Profile';
	const profileInitials = profileDisplayName
		.trim()
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0])
		.join('');
	const shouldHideNav = isMobile && navHidden;
	const isImmersiveRoute = location.pathname.includes('/immersive');
	const isAuthRoute = location.pathname === '/login' || location.pathname === '/register';
	const scrollToTop = () => window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });

	useEffect(() => {
		window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
		contentRef.current?.scrollTo({ top: 0, left: 0, behavior: 'auto' });
	}, [location.pathname]);

	useEffect(() => {
		const target = contentRef.current;
		if (!target) return;

		const onScroll = () => {
			if (!isMobile) {
				if (navHidden) setNavHidden(false);
				return;
			}
			if (rafRef.current !== null) return;
			rafRef.current = window.requestAnimationFrame(() => {
				rafRef.current = null;
				const top = target.scrollTop;
				const now = performance.now();
				const last = lastScrollRef.current;
				const dt = Math.max(1, now - last.time);
				const dy = top - last.top;
				const velocity = (dy / dt) * 1000;
				const nowToggle = performance.now();
				const canToggle = nowToggle - lastToggleRef.current > 180;

				lastScrollRef.current = { top, time: now };

				if (top <= 24) {
					setNavHidden(false);
					return;
				}

				if (dy > 0 && canToggle && (velocity > 900 || dy > 120)) {
					lastToggleRef.current = nowToggle;
					setNavHidden(true);
					return;
				}

				if (dy < 0 && canToggle && (velocity < -500 || dy < -60)) {
					lastToggleRef.current = nowToggle;
					setNavHidden(false);
				}
			});
		};

		lastScrollRef.current = { top: target.scrollTop, time: performance.now() };
		target.addEventListener('scroll', onScroll, { passive: true });

		return () => {
			target.removeEventListener('scroll', onScroll);
			if (rafRef.current !== null) {
				window.cancelAnimationFrame(rafRef.current);
				rafRef.current = null;
			}
		};
	}, [isMobile, navHidden]);

	useEffect(() => {
		if (!isMobile && navHidden) setNavHidden(false);
	}, [isMobile, navHidden]);

	return (
		<Flex position='fixed' inset={0} w='full' h='full' direction='column'>
			<Flex
				as='header'
				w='full'
				h={shouldHideNav ? '0px' : '68px'}
				px={{ base: 3, sm: 4, md: 8 }}
				py={shouldHideNav ? 0 : { base: 2, md: 3 }}
				borderBottomWidth='1px'
				borderColor='border'
				bg='background'
				position='sticky'
				top={0}
				zIndex={10}
				transition='all 0.2s ease'
				transform={shouldHideNav ? 'translateY(-100%)' : 'translateY(0)'}
				opacity={shouldHideNav ? 0 : 1}
				overflow='hidden'
			>
				<Flex align='center' gap={{ base: 3, md: 6 }} w='full'>
					<Logo />
					<Flex
						align='center'
						gap={{ base: 1.5, md: 3 }}
						ml='auto'
						wrap='nowrap'
						flexShrink={0}
						display={isAuthRoute || isImmersiveRoute ? 'none' : 'flex'}
					>
						{isAuthenticated ? (
							<>
								{canUseAuthenticatedShortcuts && (
									<>
										<Link
											asChild
											display={{ base: 'none', lg: 'inline-flex' }}
											alignItems='center'
											justifyContent='center'
											position='relative'
											flexShrink={0}
											minW='fit-content'
											h={9}
											w={9}
											borderRadius='full'
											color='pink.200'
											_hover={{
												color: 'pink.50',
												bg: 'elevated',
											}}
										>
											<NavLink
												to='/notifications'
												aria-label={
													unreadCount > 0
														? `Notificações ${unreadCount > 9 ? '9+' : unreadCount}`
														: 'Notificações'
												}
												onMouseEnter={() => onPrefetchRoute?.('/notifications')}
												onFocus={() => onPrefetchRoute?.('/notifications')}
											>
												<Icon as={Bell} boxSize={4.5} strokeWidth={2.2} />
												{unreadCount > 0 && (
													<Badge
														position='absolute'
														top='-1'
														right='-1'
														minW='1.2rem'
														h='1.2rem'
														px='1'
														display='inline-flex'
														alignItems='center'
														justifyContent='center'
														borderRadius='full'
														colorPalette='pink'
														variant='solid'
														fontSize='2xs'
													>
														{unreadCount > 9 ? '9+' : unreadCount}
													</Badge>
												)}
											</NavLink>
										</Link>
									</>
								)}
								<Link asChild>
									<NavLink
										to='/my-profile'
										aria-label={`${profileInitials} ${profileDisplayName}`}
										onMouseEnter={() => onPrefetchRoute?.('/my-profile')}
										onFocus={() => onPrefetchRoute?.('/my-profile')}
									>
										<Avatar.Root
											size={{ base: 'xs', md: 'sm' }}
											bg='purple.700'
											color='pink.50'
											border='1px solid'
											borderColor='rgba(231, 160, 185, 0.32)'
										>
											<Avatar.Image
												src={profile?.avatarUrl ?? undefined}
												alt={profile?.name ? `${profile.name}'s avatar` : 'Profile avatar'}
											/>
											<Avatar.Fallback name={profile?.name ?? profile?.nickname ?? 'Perfil'} />
										</Avatar.Root>
									</NavLink>
								</Link>
							</>
						) : (
							<>
								<Link
									asChild
									display='inline-flex'
									alignItems='center'
									justifyContent='center'
									flexShrink={0}
									minW='fit-content'
									h={{ base: 7, md: 9 }}
									px={{ base: 2, md: 3 }}
									gap={{ base: 1.5, md: 2 }}
									borderRadius='full'
									color='pink.200'
									_hover={{
										color: 'pink.50',
										bg: 'elevated',
									}}
								>
									<NavLink
										to='/login'
										aria-label='Sign in'
										onMouseEnter={() => onPrefetchRoute?.('/login')}
										onFocus={() => onPrefetchRoute?.('/login')}
									>
										<Icon as={LogIn} boxSize={{ base: 3, md: 4 }} />
										<Text
											fontSize={{ base: '2xs', md: 'sm' }}
											fontWeight='medium'
											whiteSpace='nowrap'
										>
											Sign in
										</Text>
									</NavLink>
								</Link>
								<Link
									asChild
									display='inline-flex'
									alignItems='center'
									justifyContent='center'
									flexShrink={0}
									minW='fit-content'
									h={{ base: 7, md: 9 }}
									px={{ base: 2, md: 3 }}
									gap={{ base: 1.5, md: 2 }}
									borderRadius='full'
									color='pink.200'
									bg='transparent'
									_hover={{
										color: 'pink.50',
										bg: 'elevated',
									}}
								>
									<NavLink
										to='/register'
										aria-label='Sign up'
										onMouseEnter={() => onPrefetchRoute?.('/register')}
										onFocus={() => onPrefetchRoute?.('/register')}
									>
										<Icon as={UserPlus} boxSize={{ base: 3, md: 4 }} />
										<Text
											fontSize={{ base: '2xs', md: 'sm' }}
											fontWeight='medium'
											whiteSpace='nowrap'
										>
											Sign up
										</Text>
									</NavLink>
								</Link>
							</>
						)}
					</Flex>
				</Flex>
			</Flex>

			<Flex flex='1' minH={0} w='full' overflow='hidden'>
				{!isAuthRoute && !isImmersiveRoute && (
					<NavbarSidebar
						links={links}
						currentPath={location.pathname}
						moderationCount={moderationPendingCount}
						onSameRouteClick={scrollToTop}
						onPrefetchRoute={onPrefetchRoute}
					/>
				)}

				<Flex
					flex='1'
					minW={0}
					direction='column'
					w='full'
					pb={isAuthRoute || isImmersiveRoute ? 0 : { base: '84px', lg: 0 }}
					overflowY='auto'
					scrollbarGutter='stable'
					ref={contentRef}
				>
					<Flex
						w='full'
						maxW={isImmersiveRoute || isAuthRoute ? 'full' : '2xl'}
						mx={isImmersiveRoute ? 0 : 'auto'}
						direction='column'
						minH='full'
					>
						<Outlet />
					</Flex>
				</Flex>

				{!isAuthRoute && !isImmersiveRoute && (
					<NavbarBottomNav
						links={links}
						currentPath={location.pathname}
						unreadCount={unreadCount}
						moderationCount={moderationPendingCount}
						onSameRouteClick={scrollToTop}
						onPrefetchRoute={onPrefetchRoute}
						isHidden={shouldHideNav}
					/>
				)}
			</Flex>
		</Flex>
	);
}

export type { NavbarLink };
