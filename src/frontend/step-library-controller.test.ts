import { beforeEach, describe, expect, it } from 'vitest';
import { StepLibraryController } from './step-library-controller';

describe('step library filtering', () => {
	let controller: StepLibraryController;
	let filter: HTMLInputElement;

	beforeEach(() => {
		localStorage.clear();
		document.body.innerHTML = '<input id="filter"><input id="show-builtin" type="checkbox" checked><div id="step-library"></div>';
		controller = new StepLibraryController({
			stepList: document.getElementById('step-library')!,
			customSteps: {
				setSiteName: { step: 'setSiteName', description: 'Set the site name', vars: [] },
				installPlugin: { step: 'installPlugin', builtin: true, description: 'Install a plugin', vars: [] }
			},
			showCallbacks: {}
		});
		controller.initializeStepLibrary();
		filter = document.getElementById('filter') as HTMLInputElement;
	});

	function search(value: string) {
		filter.value = value;
		filter.dispatchEvent(new Event('input'));
	}

	it.each(['[', '(', '*', '\\', '.', '?', '$'])('treats %s literally and shows a recoverable empty state', value => {
		search(value);
		expect(document.querySelectorAll('.step:not(.hidden)')).toHaveLength(0);
		expect((document.querySelector('[role="status"]') as HTMLElement).hidden).toBe(false);
		controller.clearFilter();
		expect(document.querySelectorAll('.step:not(.hidden)')).toHaveLength(2);
		expect((document.querySelector('[role="status"]') as HTMLElement).hidden).toBe(true);
	});

	it('preserves case-insensitive fuzzy matching and exposes matches in closed categories', () => {
		document.querySelectorAll('details').forEach(details => { details.open = false; });
		search('SSN');
		expect(document.querySelectorAll('.step:not(.hidden)')).toHaveLength(1);
		expect(document.querySelector('.step:not(.hidden)')?.getAttribute('data-id')).toBe('setSiteName');
		expect(document.querySelector('.step:not(.hidden)')?.closest('details')?.open).toBe(true);
	});

	it('restores collapsed categories when search clears', () => {
		const category = document.querySelector<HTMLDetailsElement>('[data-category-id="users-settings"]')!;
		category.open = false;
		search('ssn');
		expect(category.open).toBe(true);
		controller.clearFilter();
		expect(category.open).toBe(false);
	});

	it('skips disabled built-in steps during keyboard navigation', () => {
		const builtin = document.getElementById('show-builtin') as HTMLInputElement;
		builtin.checked = false;
		builtin.dispatchEvent(new Event('change'));
		filter.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
		expect(document.activeElement).toBe(document.querySelector('#step-setSiteName button.stepname'));
		document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
		expect(document.activeElement).toBe(filter);
	});

	it('counts only enabled builtin results and clears the message when they are enabled', () => {
		search('installPlugin');
		const builtin = document.getElementById('show-builtin') as HTMLInputElement;
		builtin.checked = false;
		builtin.dispatchEvent(new Event('change'));
		expect((document.querySelector('[role="status"]') as HTMLElement).hidden).toBe(false);
		builtin.checked = true;
		builtin.dispatchEvent(new Event('change'));
		expect((document.querySelector('[role="status"]') as HTMLElement).hidden).toBe(true);
	});
});
