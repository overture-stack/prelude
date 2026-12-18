// components/HeroBanner.tsx
import { css, useTheme } from '@emotion/react';
import Link from 'next/link';
import { ReactElement, ReactNode } from 'react';

export interface BreadcrumbItem {
	label: string;
	href?: string;
}

export interface HeroBannerProps {
	title: string | ReactNode;
	description?: string | ReactNode;
	breadcrumbs?: BreadcrumbItem[];
	backgroundColor?: string;
	backgroundContent?: ReactNode;
	textColor?: string;
	height?: number;
	fixed?: boolean;
}

const HeroBanner = ({
	title,
	description,
	breadcrumbs = [],
	backgroundColor,
	backgroundContent,
	textColor = '#ffffff',
	height = 120,
	fixed = true,
}: HeroBannerProps): ReactElement => {
	const theme = useTheme();

	const bgColor = backgroundColor || theme.colors.primary;

	return (
		<article
			className="hero-banner"
			data-hero="true"
			css={css`
				background-color: ${bgColor};
				box-sizing: border-box;
				color: ${textColor};
				display: flex;
				justify-content: flex-start;
				align-items: center;
				width: 100%;
				${fixed ? `height: ${height}px;` : `min-height: ${height}px;`}
				padding: ${fixed ? '20px' : '32px 20px'};
				position: ${fixed ? 'fixed' : 'relative'};
				top: ${fixed ? '60' : 'auto'};
				left: 0;
				right: 0;
				z-index: 100;
				overflow: hidden;

				@media (max-width: 768px) {
					padding: ${fixed ? '15px' : '24px 15px'};
					${fixed ? `height: ${height - 10}px;` : `min-height: ${height - 10}px;`}
				}

				@media (max-width: 480px) {
					padding: ${fixed ? '12px 15px' : '20px 15px'};
					${fixed ? `height: ${height - 20}px;` : `min-height: ${height - 20}px;`}
				}
			`}
		>
			{backgroundContent}
			<section
				css={css`
					position: relative;
					z-index: 1;
					display: flex;
					flex-direction: column;
					width: 100%;
					max-width: 1550px;
					padding: 0 1.5rem;

					@media (max-width: 768px) {
						padding: 0 1rem;
					}
				`}
			>
				{breadcrumbs.length > 0 && (
					<div
						css={css`
							display: flex;
							align-items: center;
							margin-bottom: 6px;
							font-size: 14px;

							a {
								color: rgba(255, 255, 255, 0.9);
								text-decoration: none;
								transition: color 0.2s ease;

								&:hover {
									color: white;
									text-decoration: underline;
								}
							}

							span {
								display: flex;
								align-items: center;
								color: rgba(255, 255, 255, 0.9);

								&:not(:last-child)::after {
									content: '/';
									margin: 0 8px;
									color: rgba(255, 255, 255, 0.7);
								}
							}
						`}
					>
						{breadcrumbs.map((crumb, index) => (
							<span key={index}>{crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : crumb.label}</span>
						))}
					</div>
				)}
				<h1
					css={css`
						font-size: 26px;
						font-weight: 600;
						margin: 0;
						text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8), 0 2px 16px rgba(0, 0, 0, 0.5);

						@media (min-width: 1345px) {
							font-size: 30px;
						}

						@media (max-width: 768px) {
							font-size: 24px;
						}

						@media (max-width: 480px) {
							font-size: 20px;
						}
					`}
				>
					{title}
				</h1>
				{description && (
					<p
						css={css`
							font-size: 15px;
							margin-top: 8px;
							margin-bottom: 0;
							font-weight: normal;
							max-width: 720px;
							line-height: 1.5;
							opacity: 0.9;
							text-shadow: 0 1px 4px rgba(0, 0, 0, 0.75), 0 2px 12px rgba(0, 0, 0, 0.45);

							@media (max-width: 768px) {
								font-size: 14px;
								margin-top: 4px;
							}

							@media (max-width: 480px) {
								font-size: 13px;
								margin-top: 3px;
							}
						`}
					>
						{description}
					</p>
				)}
			</section>
		</article>
	);
};

export default HeroBanner;
