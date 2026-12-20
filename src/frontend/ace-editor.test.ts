import { expect, it } from 'vitest';
import { initBlueprintEditor, setCompiledBlueprint } from './ace-editor';
import { isManualEditMode } from './app-state';

it('protects edits made before Ace loads and lets the user resume compilation', () => {
	document.body.innerHTML = `
		<div id="blueprint-compiled-wrapper">
			<textarea id="blueprint-compiled"></textarea>
			<div id="blueprint-status"></div>
		</div>
	`;
	const textarea = document.querySelector('textarea')!;
	const compile = () => setCompiledBlueprint('{"steps":[]}');
	initBlueprintEditor(compile);
	compile();
	expect(isManualEditMode.value).toBe(false);

	textarea.value = '{"landingPage":"/sample"}';
	textarea.dispatchEvent(new Event('input'));
	expect(isManualEditMode.value).toBe(true);
	document.querySelector<HTMLButtonElement>('#resume-compilation-status')!.click();
	expect(isManualEditMode.value).toBe(false);
	expect(textarea.value).toBe('{"steps":[]}');
	expect(document.querySelector('#resume-compilation-status')).toBeNull();
});
