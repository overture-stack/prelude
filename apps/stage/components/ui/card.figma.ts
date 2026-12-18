// url=https://www.figma.com/design/RaY0eGwvJXgIPmUdmz8Juk/Overture-Design-System?node-id=73-4454
// source=components/ui/card.tsx
// component=Card
import figma from 'figma';
const instance = figma.selectedInstance;

// The design system's Card has no properties; its example's text layers carry the content
const title = instance.findText('Login to your account');
const description = instance.findText('Enter your email below to login to your account');

// Its buttons, through the Button template (the form fields have no Stage component yet)
const buttons = instance.findConnectedInstances((node) => node.codeConnectId() === 'button');
const button1 = buttons[0] ? buttons[0].executeTemplate().example : undefined;
const button2 = buttons[1] ? buttons[1].executeTemplate().example : undefined;
const button3 = buttons[2] ? buttons[2].executeTemplate().example : undefined;

export default {
	example: figma.code`<Card>
	<CardHeader>
		<CardTitle>${title.type === 'TEXT' ? title.textContent : ''}</CardTitle>
		<CardDescription>${description.type === 'TEXT' ? description.textContent : ''}</CardDescription>
	</CardHeader>
	<CardContent />
	<CardFooter className="flex-col gap-2">
		${button1 ? figma.code`${button1}` : ''}
		${button2 ? figma.code`${button2}` : ''}
		${button3 ? figma.code`${button3}` : ''}
	</CardFooter>
</Card>`,
	imports: [
		'import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"',
	],
	id: 'card',
	metadata: { nestable: false },
};
