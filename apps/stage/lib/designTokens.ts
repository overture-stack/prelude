/**
 * The design tokens with a deployer's overrides applied: one source for the CSS variables
 * (shadcn and Tailwind) and the Emotion theme (Stage's own components and Arranger's).
 * Pure functions, safe to bundle for the client.
 */

import { type DesignTokenName, lightTokens, type TokenDefinition } from '../design-tokens/tokens';

export type DesignTokens = Record<DesignTokenName, string>;
export type TokenOverrides = Partial<DesignTokens>;

// Hex only, as theme.config.json has always required: Stage appends hex alpha to some colours
// (`${colors.secondary_light}20`), and a hex value cannot end the CSS rule it is written into
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export const isDesignTokenName = (name: string): name is DesignTokenName =>
	Object.prototype.hasOwnProperty.call(lightTokens, name);

export const isColorValue = (value: unknown): value is string => typeof value === 'string' && HEX_COLOR.test(value.trim());

/** #rgb and #rgba written out as #rrggbb and #rrggbbaa, lower case */
const normalizeHex = (value: string): string => {
	const digits = value.trim().slice(1).toLowerCase();
	return '#' + (digits.length <= 4 ? [...digits].map((d) => d + d).join('') : digits);
};

/** The entries of theme.config.json's "colors" that name a design token and hold a hex colour */
export const getTokenOverrides = (colors: Record<string, string> = {}): TokenOverrides => {
	const overrides: TokenOverrides = {};
	for (const [name, value] of Object.entries(colors)) {
		if (isDesignTokenName(name) && isColorValue(value)) {
			overrides[name] = normalizeHex(value);
		}
	}
	return overrides;
};

/** Every token's colour: an override wins wherever it sits in a token's chain of references */
export const resolveTokens = (overrides: TokenOverrides = {}): DesignTokens => {
	const resolved = {} as DesignTokens;
	const resolve = (name: DesignTokenName): string => {
		if (resolved[name]) return resolved[name];
		const definition: TokenDefinition = lightTokens[name];
		const value = overrides[name] ?? ('ref' in definition ? resolve(definition.ref as DesignTokenName) : definition.value);
		resolved[name] = value;
		return value;
	};
	(Object.keys(lightTokens) as DesignTokenName[]).forEach(resolve);
	return resolved;
};

/** A hex colour at an opacity from 0 to 1, replacing any alpha it already has */
export const withAlpha = (hex: string, opacity: number): string => {
	const digits = hex.replace('#', '');
	const rgb = digits.length <= 4 ? [...digits.slice(0, 3)].map((d) => d + d).join('') : digits.slice(0, 6);
	return `#${rgb}${Math.round(Math.min(1, Math.max(0, opacity)) * 255)
		.toString(16)
		.padStart(2, '0')}`;
};

/** A :root rule setting the overridden CSS variables; tokens built on them follow through var() */
export const tokenOverridesCss = (overrides: TokenOverrides): string => {
	const declarations = Object.entries(overrides)
		.map(([name, value]) => `--${name}: ${value};`)
		.join(' ');
	return declarations ? `:root { ${declarations} }` : '';
};
