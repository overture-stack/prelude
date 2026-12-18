// Exports the Overture Design System's variables as JSON, for generate-tokens.mjs.
//
// Run it inside the design system's Figma file (RaY0eGwvJXgIPmUdmz8Juk) through the Figma
// MCP server's use_figma tool, or as a Figma plugin script. It only reads. Save what it
// returns as design-tokens/figma-variables.json, then run `npm run tokens`.
//
// Exported: the "mode" collection (shadcn's semantic tokens, light and dark), "alias"
// (12-step colour scales), "mapped" (role tokens), the spacing unit, the font families and
// the "Box Shadow/..." effect styles.
// Every value is resolved through its alias chain; `aliasOf` keeps the first link.

const hex = (c) =>
	'#' +
	[c.r, c.g, c.b].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('') +
	(c.a !== undefined && c.a < 1 ? Math.round(c.a * 255).toString(16).padStart(2, '0') : '');

const collections = await figma.variables.getLocalVariableCollectionsAsync();
const byName = Object.fromEntries(collections.map((c) => [c.name, c]));
const byId = Object.fromEntries(collections.map((c) => [c.id, c]));

async function resolve(variable, modeName) {
	const collection = byId[variable.variableCollectionId] || (await figma.variables.getVariableCollectionByIdAsync(variable.variableCollectionId));
	const mode = collection.modes.find((m) => m.name === modeName) || collection.modes[0];
	const value = variable.valuesByMode[mode.modeId];
	if (value && typeof value === 'object' && value.type === 'VARIABLE_ALIAS') {
		const target = await figma.variables.getVariableByIdAsync(value.id);
		return { ...(await resolve(target, modeName)), aliasOf: target.name };
	}
	return { value: typeof value === 'object' ? hex(value) : value };
}

async function exportCollection(name, modeNames) {
	const collection = byName[name];
	const out = {};
	for (const id of collection.variableIds) {
		const variable = await figma.variables.getVariableByIdAsync(id);
		if (modeNames) {
			out[variable.name] = {};
			for (const modeName of modeNames) out[variable.name][modeName] = await resolve(variable, modeName);
		} else {
			out[variable.name] = await resolve(variable, 'light mode');
		}
	}
	return out;
}

async function lookup(collectionName, variableName) {
	for (const id of byName[collectionName].variableIds) {
		const variable = await figma.variables.getVariableByIdAsync(id);
		if (variable.name === variableName) return (await resolve(variable, 'light mode')).value;
	}
	return null;
}

async function exportShadows() {
	const out = {};
	for (const style of await figma.getLocalEffectStylesAsync()) {
		if (!style.name.startsWith('Box Shadow/')) continue;
		out[style.name.replace('Box Shadow/', '')] = style.effects
			.filter((e) => e.visible !== false && (e.type === 'DROP_SHADOW' || e.type === 'INNER_SHADOW'))
			.map((e) => ({ type: e.type, x: e.offset.x, y: e.offset.y, blur: e.radius, spread: e.spread ?? 0, color: hex(e.color) }));
	}
	return out;
}

return {
	source: { fileKey: figma.fileKey, fileName: figma.root.name },
	mode: await exportCollection('mode', ['light mode', 'dark mode']),
	alias: await exportCollection('alias'),
	mapped: await exportCollection('mapped'),
	spacing: { unit: await lookup('tw/space', 'space-x-1') },
	fonts: { body: await lookup('tw/font', 'family/body'), header: await lookup('tw/font', 'family/header') },
	shadows: await exportShadows(),
};
