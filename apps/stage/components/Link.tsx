/*
 *
 * Copyright (c) 2022 The Ontario Institute for Cancer Research. All rights reserved
 *
 *  This program and the accompanying materials are made available under the terms of
 *  the GNU Affero General Public License v3.0. You should have received a copy of the
 *  GNU Affero General Public License along with this program.
 *   If not, see <http://www.gnu.org/licenses/>.
 *
 *  THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY
 *  EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES
 *  OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT
 *  SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT,
 *  INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED
 *  TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS;
 *  OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER
 *  IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN
 *  ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 *
 */

import { css } from '@emotion/react';
import styled from '@emotion/styled';
import Link from 'next/link';
import { ComponentProps } from 'react';

import getInternalLink from '../global/utils/getInternalLink';
import defaultTheme from './theme';

const StyledLink = styled('a')`
	${({ theme }: { theme: typeof defaultTheme }) => css`
		color: ${theme.colors.secondary_accessible};
		${theme.typography.regular};
		line-height: 24px;
		&:hover {
			color: ${theme.colors.accent};
		}
	`}
`;

export const StyledLinkAsButton = styled(StyledLink)`
	${({ theme }: { theme: typeof defaultTheme }) => css`
		color: ${theme.colors.white};
		background-color: ${theme.colors.primary};
		${theme.typography.subheading2};
		line-height: 24px;
		border-radius: 5px;
		border: 1px solid ${theme.colors.accent};
		padding: 6px 15px;
		display: flex;
		justify-content: center;
		align-items: center;
		cursor: pointer;
		position: relative;
		text-decoration: none;
		&:hover {
			color: ${theme.colors.white};
			background-color: ${theme.colors.primary_dark};
		}
	`}
`;

// Next 13+ renders the <a> itself, so styling and other anchor props go on InternalLink directly
export const InternalLink = ({ path, ...props }: Omit<ComponentProps<typeof Link>, 'href'> & { path: string }) => (
	<Link href={getInternalLink({ path })} {...props} />
);

export default StyledLink;
