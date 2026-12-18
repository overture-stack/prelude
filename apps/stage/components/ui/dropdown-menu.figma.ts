// url=https://www.figma.com/design/RaY0eGwvJXgIPmUdmz8Juk/Overture-Design-System?node-id=597-279
// source=components/ui/dropdown-menu.tsx
// component=DropdownMenu
import figma from 'figma';
const instance = figma.selectedInstance;

// "State" (default, open) is the menu's interaction state: the code is the same for both

// The trigger is a Button instance, through the Button template
const trigger = instance.findInstance('Button');
let triggerCode;
if (trigger && trigger.type === 'INSTANCE') {
	triggerCode = trigger.executeTemplate().example;
}

// The open menu's example items, from their text layers
const text = (layerName) => {
	const layer = instance.findText(layerName);
	return layer.type === 'TEXT' ? layer.textContent : layerName;
};

export default {
	example: figma.code`<DropdownMenu>
	<DropdownMenuTrigger asChild>
		${triggerCode ? figma.code`${triggerCode}` : ''}
	</DropdownMenuTrigger>
	<DropdownMenuContent className="w-56" align="start">
		<DropdownMenuLabel>${text('My account')}</DropdownMenuLabel>
		<DropdownMenuGroup>
			<DropdownMenuItem>
				${text('Profile')}
				<DropdownMenuShortcut>${text('⇧⌘P')}</DropdownMenuShortcut>
			</DropdownMenuItem>
			<DropdownMenuItem>
				${text('Billing')}
				<DropdownMenuShortcut>${text('⌘B')}</DropdownMenuShortcut>
			</DropdownMenuItem>
			<DropdownMenuItem>
				${text('Settings')}
				<DropdownMenuShortcut>${text('⌘S')}</DropdownMenuShortcut>
			</DropdownMenuItem>
		</DropdownMenuGroup>
		<DropdownMenuSeparator />
		<DropdownMenuItem>
			${text('Log out')}
			<DropdownMenuShortcut>${text('⇧⌘Q')}</DropdownMenuShortcut>
		</DropdownMenuItem>
	</DropdownMenuContent>
</DropdownMenu>`,
	imports: [
		'import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"',
	],
	id: 'dropdown-menu',
	metadata: { nestable: false },
};
