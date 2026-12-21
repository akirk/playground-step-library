import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { BlueprintCompilationController } from './blueprint-compilation-controller';
import { isManualEditMode } from './app-state';

describe('BlueprintCompilationController', () => {
	let controller: BlueprintCompilationController;
	let draft: string;

	beforeEach(() => {
		document.body.textContent = '';
		isManualEditMode.value = true;
		draft = '{}';

		const playground = document.createElement('input');
		playground.id = 'playground';
		playground.value = 'https://wordpress.com/setup/onboarding/playground';
		document.body.appendChild(playground);

		const playgroundLink = document.createElement('a');
		playgroundLink.id = 'playground-link';
		document.body.appendChild(playgroundLink);

		const iframe = document.createElement('iframe');

		controller = new BlueprintCompilationController({
			getBlueprintValue: () => draft,
			setBlueprintValue: () => {},
			blueprintUIDeps: {
				playgroundIframe: iframe
			}
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		isManualEditMode.value = false;
		document.body.textContent = '';
	});

	it.each(['{"broken"', 'null', '[]'])('rejects invalid manual input %s instead of reusing the last URL', input => {
		const alert = vi.fn();
		vi.stubGlobal('alert', alert);
		vi.spyOn(console, 'error').mockImplementation(() => {});
		expect(controller.transformJson()).toBe(true);
		draft = input;
		expect(controller.transformJson({ updatePreview: false })).toBe(false);
		expect(alert).toHaveBeenCalledOnce();
	});

	it('updates the link from the latest manual draft', () => {
		controller.transformJson();
		draft = '{"landingPage":"/sample"}';
		expect(controller.transformJson({ updatePreview: false })).toBe(true);
		const link = document.querySelector<HTMLAnchorElement>('#playground-link')!;
		expect(JSON.parse(decodeURIComponent(link.hash.slice(1))).landingPage).toBe('/sample');
	});

	it('should not prefix https custom playground URLs again', () => {
		controller.transformJson();

		const playgroundLink = document.getElementById('playground-link') as HTMLAnchorElement;
		expect(playgroundLink.href).toMatch(/^https:\/\/wordpress\.com\/setup\/onboarding\/playground\/#/);
		expect(playgroundLink.href).not.toContain('https://https');
	});
});
