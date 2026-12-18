// components/NavBar/NavBar.tsx
import { css, useTheme } from '@emotion/react';
import { createRef, ReactElement } from 'react';

import { getConfig } from '../../global/config';
import {
	ARRANGER_GQL_DIFFERENTIAL_EXPRESSION,
	ARRANGER_GQL_EXPRESSION,
	ARRANGER_GQL_MUTATION,
	ARRANGER_GQL_PROTEIN,
	ARRANGER_GQL_PROTEIN_ABUNDANCE,
	ARRANGER_INTROSPECTION,
	ARRANGER_INTROSPECTION_DIFFERENTIAL_EXPRESSION,
	ARRANGER_INTROSPECTION_EXPRESSION,
	ARRANGER_INTROSPECTION_MUTATION,
	ARRANGER_INTROSPECTION_PROTEIN,
	ARRANGER_INTROSPECTION_PROTEIN_ABUNDANCE,
	ARRANGER_INTROSPECTION_SQON,
	INTERNAL_PATHS,
} from '../../global/utils/constants';
import { InternalLink } from '../Link';
import defaultTheme from '../theme';

import labIcon from '@/public/images/navbar-logo.png';
import DataTablesDropdown from './DataTablesDropdown';
import DictionaryDropdown from './DictionaryDropdown';
import DocumentationDropdown from './DocumentationDropdown';
import Dropdown from './Dropdown';
import FlyoutMenuItem from './FlyoutMenuItem';
import { navItemStyles, StyledListLink } from './styles';

export const navBarRef = createRef<HTMLDivElement>();

const NavBar = (): ReactElement => {
	const theme: typeof defaultTheme = useTheme();
	const { NEXT_PUBLIC_LAB_NAME } = getConfig();

	return (
		<div
			ref={navBarRef}
			css={css`
				/* The CRE mocks' Main Nav (Figma CRE file, Local components, 497:20572) */
				display: flex;
				align-items: center;
				justify-content: flex-start;
				height: ${theme.dimensions.navbar.height}px;
				padding: 0 19px;
				background: ${theme.tokens.background};
				border-bottom: 1px solid ${theme.tokens.border};
				position: fixed;
				top: 0;
				left: 0;
				z-index: 666;
				width: 100%;
				min-width: 100%;
				max-width: 100vw;
				box-sizing: border-box;
			`}
		>
			<InternalLink
				path={INTERNAL_PATHS.HOME}
				css={css`
					display: flex;
					align-items: center;
					gap: 12px;
					flex-shrink: 0;
					text-decoration: none;
					${theme.typography.heading};
					color: ${theme.tokens.foreground};
				`}
			>
				<img
					src={labIcon.src}
					alt="Prelude Logo"
					css={css`
						width: ${theme.dimensions.labIcon.width}px;
						height: auto;
						@media (max-width: 425px) {
							display: none;
						}
					`}
				/>
				<span
					css={css`
						white-space: nowrap;
						@media (max-width: 884px) {
							display: none;
						}
					`}
				>
					{NEXT_PUBLIC_LAB_NAME}
				</span>
			</InternalLink>

			<nav
				css={css`
					display: flex;
					align-items: center;
					gap: 4px;
					margin-left: 51px;
				`}
			>
				<DataTablesDropdown />
				<DictionaryDropdown />
				<DocumentationDropdown />
				<Dropdown
					css={navItemStyles(theme)}
					data={[
						<StyledListLink href={ARRANGER_INTROSPECTION} target="_blank" rel="noopener noreferrer">
							Server Introspection
						</StyledListLink>,
						<StyledListLink href={ARRANGER_INTROSPECTION_SQON} target="_blank" rel="noopener noreferrer">
							SQON Introspection
						</StyledListLink>,
						<FlyoutMenuItem
							label="Field Definitions"
							items={[
								{ label: 'Differential Expression', href: ARRANGER_INTROSPECTION_DIFFERENTIAL_EXPRESSION },
								{ label: 'Mutation', href: ARRANGER_INTROSPECTION_MUTATION },
								{ label: 'Expression', href: ARRANGER_INTROSPECTION_EXPRESSION },
								{ label: 'Protein', href: ARRANGER_INTROSPECTION_PROTEIN },
								{ label: 'Protein Abundance', href: ARRANGER_INTROSPECTION_PROTEIN_ABUNDANCE },
							]}
						/>,
						<FlyoutMenuItem
							label="GraphQL Playground"
							items={[
								{ label: 'Differential Expression', href: ARRANGER_GQL_DIFFERENTIAL_EXPRESSION },
								{ label: 'Mutation', href: ARRANGER_GQL_MUTATION },
								{ label: 'Expression', href: ARRANGER_GQL_EXPRESSION },
								{ label: 'Protein', href: ARRANGER_GQL_PROTEIN },
								{ label: 'Protein Abundance', href: ARRANGER_GQL_PROTEIN_ABUNDANCE },
							]}
						/>,
					]}
					label="Developer Tools"
					urls={[]}
				/>
			</nav>
		</div>
	);
};

export default NavBar;
