import { css, useTheme } from '@emotion/react';
import { ReactElement } from 'react';

import { Button } from '@/components/ui/button';

const HomeAcknowledgements = (): ReactElement => {
	const theme = useTheme();

	return (
		<div
			css={css`
				background-color: ${theme.colors.white};
				border-radius: 8px;
				box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
				border: 1px solid ${theme.colors.grey_3};
				width: 100%;
			`}
		>
			<div
				css={css`
					padding: 24px;
					display: flex;
					flex-direction: column;
					justify-content: space-between;
					height: 100%;
				`}
			>
				<div>
					<h3
						css={css`
							font-size: 1.125rem;
							font-weight: 600;
							color: ${theme.colors.primary_dark};
							margin-bottom: 16px;
							border-bottom: 1px solid ${theme.colors.grey_3};
							padding-bottom: 8px;
						`}
					>
						Acknowledgements
					</h3>
					<p
						css={css`
							font-size: 0.875rem;
							color: ${theme.colors.grey_6};
							margin-bottom: 16px;
						`}
					>
						This portal is developed by the OICR Genome Informatics group. It is the internal QA test bed for the
						Conversational Research Environment (CRE) and the Arranger MCP server, used to check changes before they
						reach our development environments and pilots.
					</p>
				</div>
				<Button asChild className="self-start">
					<a href="https://genome-informatics.oicr.on.ca/" target="_blank" rel="noopener noreferrer">
						OICR Genome Informatics
					</a>
				</Button>
			</div>
		</div>
	);
};

export default HomeAcknowledgements;
