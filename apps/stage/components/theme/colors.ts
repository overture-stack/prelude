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


/**
 * Stage's Emotion colour names, each taken from an Overture Design System token
 * (design-tokens/tokens.ts, generated from the Figma variables).
 *
 * The names stay as Stage's components and the Arranger and Lectern theme adapters use them.
 * Where the design system has no colour of that name, the token is the nearest in the same
 * family: Stage's navy primary moves onto the design system's blue primary scale, its sky-blue
 * secondary onto the same scale, the dark-blue accent1 onto information (indigo), the pink
 * accent2 onto tertiary, the lime accent3 onto warning, and greys onto neutral.
 *
 * Values stay concrete colours, not var(--...), because Stage appends hex alpha to some
 * (`${colors.secondary_light}20`) and Arranger passes some through the `color` library.
 */

import { type DesignTokenName, lightTokens } from '../../design-tokens/tokens';
import { type DesignTokens, resolveTokens } from '../../lib/designTokens';

export const stageColorTokens = {
	white: 'neutral-white',
	black: 'neutral-12',
	red: 'error-9',

	grey_1: 'neutral-2',
	grey_2: 'neutral-4',
	grey_3: 'neutral-8',
	grey_4: 'information-7',
	grey_5: 'neutral-11',
	grey_6: 'neutral-12',
	grey_highlight: 'neutral-5',

	grayscale_dark: 'neutral-12',
	grayscale_medium: 'neutral-11',
	grayscale_light: 'neutral-8',
	grayscale_lighter: 'neutral-5',
	grayscale_lightest: 'neutral-3',
	grayscale_pale: 'neutral-2',

	primary: 'primary',
	primary_dark: 'primary-12',
	primary_darker: 'primary-12',
	primary_light: 'primary-10',
	primary_lighter: 'primary-9',
	primary_lightest: 'primary-8',
	primary_pale: 'primary-3',
	primary_palest: 'primary-2',

	secondary: 'primary-11',
	secondary_dark: 'primary-9',
	secondary_light: 'primary-8',
	secondary_lighter: 'primary-7',
	secondary_lightest: 'primary-5',
	secondary_pale: 'primary-4',
	secondary_palest: 'primary-2',
	secondary_accessible: 'primary-11',
	secondary_1: 'primary-5',
	secondary_2: 'primary-8',
	secondary_black: 'neutral-12',

	accent1_dark: 'information-12',
	accent1_medium: 'information-10',
	accent1_light: 'information-9',
	accent1_lighter: 'information-7',
	accent1_lightest: 'information-6',
	accent1_pale: 'information-3',

	accent2: 'tertiary-9',
	accent2_dark: 'tertiary-10',
	accent2_medium: 'tertiary-9',
	accent2_light: 'tertiary-8',
	accent2_lighter: 'tertiary-7',
	accent2_lightest: 'tertiary-5',
	accent2_pale: 'tertiary-3',

	accent3: 'warning-9',
	accent3_dark: 'warning-10',
	accent3_medium: 'warning-9',
	accent3_light: 'warning-6',
	accent3_lighter: 'warning-4',
	accent3_lightest: 'warning-3',
	accent3_pale: 'warning-2',

	accent: 'information-10',
	accent_dark: 'information-12',
	accent_light: 'information-9',
	accent_1: 'information-3',

	gradient_start: 'primary-9',
	gradient_end: 'secondary-7',

	success: 'success-9',
	success_dark: 'success-11',
	success_light: 'success-3',

	error: 'error-9',
	error_dark: 'error-11',
	error_light: 'error-3',
	error_1: 'error-3',
	error_2: 'error-5',

	warning: 'warning-9',
	warning_dark: 'warning-11',
	warning_light: 'warning-2',
	warning_1: 'warning-2',
} as const satisfies Record<string, DesignTokenName>;

export type StageColorName = keyof typeof stageColorTokens;

const hexToRgbTriple = (hex: string): string => {
	const digits = hex.replace('#', '');
	const full = digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits.slice(0, 6);
	return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)).join(', ');
};

/** Stage's colour names, from resolved design tokens */
export const buildColors = (tokens: DesignTokens) => {
	const named = Object.fromEntries(
		Object.entries(stageColorTokens).map(([name, token]) => [name, tokens[token]]),
	) as Record<StageColorName, string>;

	return {
		...named,
		// derived from the named colours above
		accent_light_rgb: hexToRgbTriple(named.accent_light),
		accent_highlight: `${named.accent_light}40`,
		gradient: `linear-gradient(90deg, ${named.gradient_start} 0%, ${named.gradient_end} 100%)`,
	};
};

export type StageColors = ReturnType<typeof buildColors>;

// Checked when the module loads: every token named above exists (the type check covers it too)
Object.values(stageColorTokens).forEach((token) => {
	if (!(token in lightTokens)) throw new Error(`Stage colour maps to unknown design token "${token}"`);
});

const colors: StageColors = buildColors(resolveTokens());

export default colors;
