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

import React, { useMemo } from 'react';
import Head from 'next/head';
import { ThemeProvider } from '@emotion/react';
import { AuthProvider } from '../global/hooks/useAuthContext';
import { PageContext } from '../global/hooks/usePageContext';
import { ClientSideGetInitialPropsContext } from '../global/utils/pages/types';
import { ThemeConfig, applyThemeConfig, getThemeConfigCss } from '../lib/themeConfig';

import defaultTheme from './theme';
import { Toaster } from './ui/sonner';
import { googleFontsUrl as defaultFontsUrl } from '../design-tokens/tokens';

const Root = ({
	children,
	pageContext,
	session,
	themeConfig = {},
}: {
	children: React.ReactElement;
	pageContext: ClientSideGetInitialPropsContext;
	session: any;
	themeConfig?: ThemeConfig;
}) => {
	const theme = useMemo(() => applyThemeConfig(defaultTheme, themeConfig), [themeConfig]);
	// theme.config.json's token overrides as CSS variables, for Tailwind and the shadcn components
	const tokenOverridesCss = useMemo(() => getThemeConfigCss(themeConfig), [themeConfig]);

	// Font family names are written into CSS, so only plain names are used
	const fontName = (name?: string) => (name && /^[A-Za-z0-9 ]+$/.test(name) ? name : undefined);
	const fontFamily = fontName(themeConfig?.fonts?.base);
	const headingFontFamily = fontName(themeConfig?.fonts?.heading);
	const configFontsUrl = themeConfig?.fonts?.googleFontsUrl;
	const googleFontsUrl = configFontsUrl && configFontsUrl !== defaultFontsUrl ? configFontsUrl : undefined;

	return (
		<>
			<Head>
				<meta name="viewport" content="width=device-width, initial-scale=1.0" />
				{googleFontsUrl && (
					<link href={googleFontsUrl} rel="stylesheet" />
				)}
			</Head>
			<style>
				{`
        body {
          font-family: var(--stage-font-base);
          margin: 0;
          position: absolute;
          top: 0px;
          bottom: 0px;
          left: 0px;
          right: 0px;
        }
        #__next {
          position: absolute;
          top: 0px;
          bottom: 0px;
          left: 0px;
          right: 0px;
        }
        ${fontFamily ? `:root { --stage-font-base: '${fontFamily}', sans-serif; }` : ''}
        ${headingFontFamily ? `:root { --stage-font-heading: '${headingFontFamily}', sans-serif; }` : ''}
        ${tokenOverridesCss}
      `}
			</style>

			<AuthProvider session={session}>
				<PageContext.Provider value={pageContext}>
					<ThemeProvider theme={theme}>
						{children}
						{/* shadcn's Sonner, for toast() anywhere in the app; light until dark mode is added */}
						<Toaster theme="light" />
					</ThemeProvider>
				</PageContext.Provider>
			</AuthProvider>
		</>
	);
};

export default Root;
