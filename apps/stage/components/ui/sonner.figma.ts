// url=https://www.figma.com/design/RaY0eGwvJXgIPmUdmz8Juk/Overture-Design-System?node-id=1468-6037
// source=components/ui/sonner.tsx
// component=Toaster
import figma from 'figma';
const instance = figma.selectedInstance;

// Each type is a toast() call; Stage mounts the Toaster once, in components/Root.tsx.
// A "promise" toast shows its loading state, toast.loading().
const call = instance.getEnum('Type', {
	default: 'toast',
	success: 'toast.success',
	info: 'toast.info',
	warning: 'toast.warning',
	error: 'toast.error',
	promise: 'toast.loading',
});

const texts = instance.findLayers((node) => node.type === 'TEXT');
const message = texts.length > 0 ? texts[0].textContent : '';

export default {
	example: figma.code`${call}("${message}")`,
	imports: ['import { toast } from "sonner"'],
	id: 'sonner',
	metadata: { nestable: false },
};
