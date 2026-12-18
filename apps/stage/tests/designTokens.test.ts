import fs from 'fs';
import path from 'path';

import { stageColorTokens } from '../components/theme/colors';
import defaultTheme from '../components/theme';
import { fonts, googleFontsUrl, lightTokens, semanticTokenNames, shadows } from '../design-tokens/tokens';
import { getTokenOverrides, resolveTokens, tokenOverridesCss, withAlpha } from '../lib/designTokens';
import { applyThemeConfig, getThemeConfigCss } from '../lib/themeConfig';

const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/;

describe('resolveTokens', () => {
	it('resolves the design system defaults through their references', () => {
		const tokens = resolveTokens();
		expect(tokens.primary).toBe('#007ab3');
		expect(tokens.ring).toBe('#007ab3');
		expect(tokens['surface-action']).toBe('#007ab3');
		expect(tokens.background).toBe('#ffffff');
		expect(tokens['card-foreground']).toBe('#233e52');
	});

	it('gives every token a hex colour', () => {
		const tokens = resolveTokens();
		for (const name of Object.keys(lightTokens)) {
			expect(tokens[name as keyof typeof tokens]).toMatch(HEX);
		}
	});

	it('carries an override of a scale step to every token built on it', () => {
		const tokens = resolveTokens({ 'primary-11': '#123456' });
		expect(tokens['surface-action']).toBe('#123456');
		expect(tokens.primary).toBe('#123456');
		expect(tokens.ring).toBe('#123456');
		expect(tokens['primary-10']).toBe('#0d91c8');
	});

	it('carries an override of a semantic token only to tokens that reference it', () => {
		const tokens = resolveTokens({ primary: '#123456' });
		expect(tokens.primary).toBe('#123456');
		expect(tokens.ring).toBe('#123456');
		expect(tokens['surface-action']).toBe('#007ab3');
	});
});

describe('getTokenOverrides', () => {
	it('keeps token names with hex values, written out in full', () => {
		expect(getTokenOverrides({ primary: '#ABC', 'primary-11': ' #11223344 ' })).toEqual({
			primary: '#aabbcc',
			'primary-11': '#11223344',
		});
	});

	it('drops unknown names, non-hex values and anything that could break out of the CSS rule', () => {
		expect(
			getTokenOverrides({
				_readme: 'text',
				primary_dark: '#000000',
				'not-a-token': '#000000',
				background: 'rgb(0, 0, 0)',
				foreground: 'red; } body { display: none',
				ring: '#12345',
			}),
		).toEqual({});
	});

	it('writes overrides as CSS variables, and nothing when there are none', () => {
		expect(tokenOverridesCss({ primary: '#aa0000', 'text-body': '#111111' })).toBe(
			':root { --primary: #aa0000; --text-body: #111111; }',
		);
		expect(tokenOverridesCss({})).toBe('');
		expect(getThemeConfigCss({ colors: { primary: '#aa0000', primary_dark: '#000000' } })).toBe(
			':root { --primary: #aa0000; }',
		);
	});
});

describe('withAlpha', () => {
	it('sets the opacity of a hex colour, replacing any it had', () => {
		expect(withAlpha('#202020', 0.7)).toBe('#202020b3');
		expect(withAlpha('#20202080', 1)).toBe('#202020ff');
		expect(withAlpha('#abc', 0)).toBe('#aabbcc00');
	});
});

describe('the Emotion theme', () => {
	it('takes every Stage colour from a design token', () => {
		const tokens = resolveTokens();
		for (const [name, token] of Object.entries(stageColorTokens)) {
			expect(defaultTheme.colors[name as keyof typeof stageColorTokens]).toBe(tokens[token]);
		}
		expect(defaultTheme.colors.primary).toBe('#007ab3');
		expect(defaultTheme.colors.accent_highlight).toBe('#437da940');
		expect(defaultTheme.colors.accent_light_rgb).toBe('67, 125, 169');
	});

	it('follows token overrides, including the colours computed from them', () => {
		const theme = applyThemeConfig(defaultTheme, { colors: { 'primary-11': '#123456' } });
		expect(theme.colors.primary).toBe('#123456');
		expect(theme.colors.secondary).toBe('#123456');
		expect(theme.components.Input.borderColor).toBe('#123456');
	});

	it("still applies Stage's older colour names to that colour only", () => {
		const theme = applyThemeConfig(defaultTheme, { colors: { accent_dark: '#ff00ff', grey_1: 'not-a-colour' } });
		expect(theme.colors.accent_dark).toBe('#ff00ff');
		expect(theme.colors.accent1_dark).toBe(defaultTheme.colors.accent1_dark);
		expect(theme.colors.grey_1).toBe(defaultTheme.colors.grey_1);
	});

	it('gives the design tokens by name, following overrides', () => {
		expect(defaultTheme.tokens['surface-information']).toBe('#f4f9fe');
		expect(defaultTheme.radii['2xl']).toBe('18px');
		expect(defaultTheme.shadows['shadow-xs']).toBe('0px 1px 2px 0px #0000001a');
		const theme = applyThemeConfig(defaultTheme, { colors: { border: '#123456' } });
		expect(theme.tokens.border).toBe('#123456');
		expect(theme.tokens['sidebar-border']).toBe('#123456');
	});

	it('is the default theme when theme.config.json sets no colours', () => {
		expect(applyThemeConfig(defaultTheme, {}).colors).toEqual(defaultTheme.colors);
	});
});

describe('the generated files', () => {
	it('define every token as a CSS variable (npm run tokens has been run)', () => {
		const css = fs.readFileSync(path.join(__dirname, '../styles/design-tokens.css'), 'utf8');
		for (const name of Object.keys(lightTokens)) {
			expect(css).toContain(`\t--${name}: `);
			expect(css).toContain(`\t--color-${name}: var(--${name});`);
		}
	});

	it("give the design system's fonts and shadows", () => {
		const css = fs.readFileSync(path.join(__dirname, '../styles/design-tokens.css'), 'utf8');
		expect(fonts).toEqual({ body: 'Open Sans', header: 'Lato' });
		expect(css).toContain(`--stage-font-base: 'Open Sans', sans-serif;`);
		expect(css).toContain(`--stage-font-heading: 'Lato', sans-serif;`);
		for (const [name, value] of Object.entries(shadows)) {
			expect(css).toContain(`\t--${name}: ${value};`);
		}
		const config = JSON.parse(fs.readFileSync(path.join(__dirname, '../theme.config.json'), 'utf8'));
		expect(config.fonts).toMatchObject({ base: 'Open Sans', heading: 'Lato', googleFontsUrl });
	});

	it("ship the design system's values in theme.config.json", () => {
		const config = JSON.parse(fs.readFileSync(path.join(__dirname, '../theme.config.json'), 'utf8'));
		const tokens = resolveTokens();
		const shipped = Object.keys(config.colors).filter((key) => key !== '_readme');
		expect(shipped.length).toBeGreaterThan(0);
		for (const name of shipped) {
			expect(semanticTokenNames).toContain(name);
			expect(config.colors[name]).toBe(tokens[name as keyof typeof tokens]);
		}
	});
});
