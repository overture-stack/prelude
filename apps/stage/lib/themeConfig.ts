/**
 * Theme config types and how theme.config.json is applied — no Node.js APIs, safe to bundle for client.
 *
 * theme.config.json's "colors" override design tokens by name ("primary", "primary-11",
 * "text-headings", ...). The overrides reach every part of the UI from one place:
 * - as CSS variables (getThemeConfigCss), read by Tailwind and the shadcn components;
 * - in the Emotion theme (applyThemeConfig), read by Stage's own components and, through the
 *   theme adapters, by Arranger's tables and facets.
 * Keys that are Stage's older Emotion colour names ("primary_dark", ...) and not token names
 * still override that one colour in the Emotion theme, so existing configs keep working.
 */

import buildComponents from '../components/theme/components';
import { buildColors } from '../components/theme/colors';
import { getTokenOverrides, isColorValue, isDesignTokenName, resolveTokens, tokenOverridesCss } from './designTokens';

export interface ThemeConfig {
	colors?: Record<string, string>;
	fonts?: {
		base?: string;
		heading?: string;
		googleFontsUrl?: string;
	};
}

/** The Emotion theme with theme.config.json's colours applied */
export function applyThemeConfig<T extends { colors: Record<string, string>; tokens: Record<string, string> }>(defaultTheme: T, config: ThemeConfig): T {
	const configColors = config?.colors ?? {};
	const tokens = resolveTokens(getTokenOverrides(configColors));
	const colors: Record<string, string> = buildColors(tokens);

	for (const [name, value] of Object.entries(configColors)) {
		if (!isDesignTokenName(name) && name in colors && isColorValue(value)) {
			colors[name] = value.trim();
		}
	}

	return {
		...defaultTheme,
		colors,
		tokens,
		components: buildComponents(colors as ReturnType<typeof buildColors>),
	};
}

/** CSS for the token overrides in theme.config.json, as CSS variables on :root ('' when none) */
export const getThemeConfigCss = (config: ThemeConfig): string => tokenOverridesCss(getTokenOverrides(config?.colors));
