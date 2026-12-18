// url=https://www.figma.com/design/RaY0eGwvJXgIPmUdmz8Juk/Overture-Design-System?node-id=73-3681
// source=components/ui/button.tsx
// component=Button
import figma from 'figma';
const instance = figma.selectedInstance;

// The design system's "Type" mixes variants, sizes and shapes
const type = instance.getEnum('Type', {
	primary: 'primary',
	secondary: 'secondary',
	outline: 'outline',
	ghost: 'ghost',
	link: 'link',
	destructive: 'destructive',
	icon: 'icon',
	'primary icon': 'primary-icon',
	'with icon': 'with-icon',
	loading: 'loading',
	Rounded: 'rounded',
	'Size-small': 'size-small',
	'Size-default': 'size-default',
	'Size-large': 'size-large',
	// No Stage component for a button group yet: shown as a single Button
	'Button group': 'button-group',
});

const variant = {
	secondary: 'secondary',
	outline: 'outline',
	ghost: 'ghost',
	link: 'link',
	destructive: 'destructive',
	icon: 'outline',
}[type];

const size = {
	'size-small': 'sm',
	'size-large': 'lg',
	icon: 'icon',
	'primary-icon': 'icon',
}[type];

// hover, focus and press are interaction states, with no prop
const state = instance.getEnum('State', {
	default: 'default',
	hover: 'hover',
	focus: 'focus',
	press: 'press',
	disabled: 'disabled',
	loading: 'loading',
});
const disabled = state === 'disabled' || state === 'loading' || type === 'loading';

// The label is a text layer, not a component property
const texts = instance.findLayers((node) => node.type === 'TEXT');
const label = texts.length > 0 ? texts[0].textContent : '';

const icons = instance.findLayers((node) => node.type === 'INSTANCE');
let iconCode;
if (icons[0] && icons[0].type === 'INSTANCE') {
	iconCode = icons[0].executeTemplate().example;
}

export default {
	example: figma.code`<Button${variant ? ` variant="${variant}"` : ''}${size ? ` size="${size}"` : ''}${
		type === 'rounded' ? ' className="rounded-full"' : ''
	}${disabled ? ' disabled' : ''}>
	${iconCode ? figma.code`${iconCode}` : ''}${size === 'icon' ? '' : label}
</Button>`,
	imports: ['import { Button } from "@/components/ui/button"'],
	id: 'button',
	metadata: { nestable: true },
};
