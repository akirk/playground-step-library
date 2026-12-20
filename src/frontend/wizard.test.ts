import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isManualEditMode } from './app-state';
import { initWizard } from './wizard';

const markup = readFileSync('index.html', 'utf8');
const click = (selector: string) => document.querySelector<HTMLElement>(selector)!.click();

describe('Blueprint wizard', () => {
	beforeEach(() => {
		// Use the shipped wizard and category IDs so mismatched containers fail here.
		const template = document.createElement('template');
		template.innerHTML = markup;
		document.body.replaceChildren(
			template.content.querySelector('#wizard-mode-toggle')!,
			template.content.querySelector('#wizard-container')!,
			template.content.querySelector('#blueprint-steps')!
		);
		initWizard({
			customSteps: {
				setSiteName: {
					step: 'setSiteName',
					vars: [
						{ name: 'sitename', samples: ['Sample'] },
						{ name: 'tagline', samples: ['Sample tagline'] }
					]
				},
				addPost: { step: 'addPost', vars: [{ name: 'homepage', type: 'boolean', samples: [false] }] },
				runPHP: { step: 'runPHP', vars: [] }
			}
		});
	});

	afterEach(() => {
		isManualEditMode.value = false;
	});

	it('keeps the existing blueprint when exiting without applying', () => {
		const steps = document.getElementById('blueprint-steps')!;
		steps.textContent = 'Previous work';
		isManualEditMode.value = true;
		click('#wizard-mode-toggle');
		click('#wizard-close');
		expect(steps.textContent).toBe('Previous work');
		expect(isManualEditMode.value).toBe(true);
		expect(document.querySelector('dialog')!.open).toBe(false);
	});

	it('resumes compilation on apply and keeps cleared fields empty', () => {
		isManualEditMode.value = true;
		click('#wizard-mode-toggle');
		click('#wizard-next');
		click('#wizard-config-steps button');
		click('#wizard-next');
		const tagline = document.querySelector<HTMLInputElement>('#wizard-setSiteName-tagline')!;
		expect(tagline.value).toBe('Sample tagline');
		tagline.value = '';
		tagline.dispatchEvent(new Event('input'));
		click('#wizard-next');
		click('#wizard-finish');
		expect(isManualEditMode.value).toBe(false);
		expect(document.querySelector<HTMLInputElement>('#blueprint-steps [name="tagline"]')!.value).toBe('');
	});

	it('shows each step group, keeps edits across navigation and applies them to the builder', () => {
		click('#wizard-mode-toggle');
		click('#wizard-next');
		expect(document.querySelectorAll('.wizard-step-grid button')).toHaveLength(3);
		click('#wizard-config-steps button');
		click('#wizard-content-steps button');
		click('#wizard-next');
		const siteName = document.querySelector<HTMLInputElement>('#wizard-setSiteName-sitename')!;
		expect(siteName.value).toBe('Sample');
		siteName.value = 'My site';
		siteName.dispatchEvent(new Event('input'));
		click('#wizard-addPost-homepage');
		click('#wizard-prev');
		click('#wizard-next');
		click('#wizard-next');
		click('#wizard-finish');
		expect(document.querySelector<HTMLInputElement>('#blueprint-steps [name="sitename"]')!.value).toBe('My site');
		expect(document.querySelector<HTMLInputElement>('#blueprint-steps [name="homepage"]')!.checked).toBe(true);
	});
});
