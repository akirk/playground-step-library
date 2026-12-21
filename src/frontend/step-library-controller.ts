/**
 * Step Library Controller
 * Manages the step library UI, filtering, and My Steps functionality
 */

import { StepDefinition, ShowCallbacks } from './types';
import { createStep } from './step-renderer';
import { fixMouseCursor } from './dom-utils';
import { getMySteps } from './custom-steps';
import { STEP_CATEGORIES, STEP_CATEGORY_MAP } from '../step-categories';

export interface StepLibraryControllerDependencies {
	stepList: HTMLElement;
	customSteps: Record<string, StepDefinition>;
	showCallbacks: ShowCallbacks;
}

export class StepLibraryController {
	private deps: StepLibraryControllerDependencies;
	private categoryContainers = new Map<string, HTMLElement>();
	private emptyResults = document.createElement('p');
	private collapsedBeforeSearch = new Set<HTMLDetailsElement>();

	constructor(deps: StepLibraryControllerDependencies) {
		this.deps = deps;
		this.setupEventListeners();
	}

	/**
	 * Initialize the step library with all available steps
	 */
	initializeStepLibrary(): void {
		// Create "My Steps" category (initially hidden, shown when steps exist)
		const myStepsDetails = this.createCategoryElement('my-steps', 'My Steps');
		myStepsDetails.classList.add('hidden');
		this.deps.stepList.appendChild(myStepsDetails);

		// Create category containers
		for (const category of STEP_CATEGORIES) {
			const details = this.createCategoryElement(category.id, category.label);
			this.deps.stepList.appendChild(details);
		}

		// Create "Other" category for uncategorized steps
		const otherDetails = this.createCategoryElement('other', 'Other');
		this.deps.stepList.appendChild(otherDetails);

		// Populate step library with all custom steps
		for (const name in this.deps.customSteps) {
			const data = this.deps.customSteps[name];

			// Skip deprecated or hidden steps
			if ( data.deprecated || data.hidden ) {
				continue;
			}

			data.step = name;
			const step = createStep(name, data, this.deps.showCallbacks);
			step.querySelectorAll('input,textarea').forEach(fixMouseCursor);

			const categoryId = STEP_CATEGORY_MAP[name] || 'other';
			const container = this.categoryContainers.get(categoryId);
			if (container) {
				container.appendChild(step);
			}
		}

		// Load custom steps from localStorage
		const mySteps = getMySteps();
		for (const name in mySteps) {
			const data = mySteps[name];
			this.insertMyStep(name, data);
		}

		this.emptyResults.className = 'empty-results';
		this.emptyResults.setAttribute('role', 'status');
		this.deps.stepList.appendChild(this.emptyResults);
		this.handleFilterInput();
	}

	/**
	 * Create a collapsible category element
	 */
	private createCategoryElement(id: string, label: string): HTMLDetailsElement {
		const details = document.createElement('details');
		details.className = 'step-category';
		details.dataset.categoryId = id;
		details.open = true;

		const summary = document.createElement('summary');
		summary.className = 'step-category-header';
		summary.textContent = label;
		details.appendChild(summary);

		const stepsContainer = document.createElement('div');
		stepsContainer.className = 'step-category-steps';
		details.appendChild(stepsContainer);

		this.categoryContainers.set(id, stepsContainer);

		return details;
	}

	/**
	 * Insert a custom "My Step" into the step library
	 */
	insertMyStep(name: string, data: StepDefinition): void {
		data.mine = true;

		const myStepsContainer = this.categoryContainers.get('my-steps');
		if (!myStepsContainer) return;

		// Find the correct alphabetical position within "My Steps"
		let beforeStep: Element | null = null;
		for (const child of Array.from(myStepsContainer.children)) {
			const childElement = child as HTMLElement;
			if (childElement.dataset && childElement.dataset.id && childElement.dataset.id > name) {
				beforeStep = child;
				break;
			}
		}

		const step = createStep(name, data, this.deps.showCallbacks);
		myStepsContainer.insertBefore(step, beforeStep);
		this.handleFilterInput();
		step.querySelectorAll('input,textarea').forEach(fixMouseCursor);
	}

	/**
	 * Setup event listeners for step library UI
	 */
	private setupEventListeners(): void {
		// Filter input - use 'input' event for better mobile support
		const filterInput = document.getElementById('filter') as HTMLInputElement;
		if (filterInput) {
			filterInput.addEventListener('input', () => {
				this.handleFilterInput();
			});
			filterInput.addEventListener('keydown', event => {
				if (event.key === 'ArrowDown') {
					event.preventDefault();
					this.visibleStepButtons()[0]?.focus();
				}
			});
		}

		document.getElementById('show-builtin')?.addEventListener('change', () => this.handleFilterInput());

		this.deps.stepList.addEventListener('keydown', event => {
			const step = event.target as HTMLElement;
			if (!step.matches('.stepname')) return;
			if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
			event.preventDefault();
			const steps = this.visibleStepButtons();
			const index = steps.indexOf(step) + (event.key === 'ArrowDown' ? 1 : -1);
			if (index < 0) filterInput?.focus();
			else steps[index]?.focus();
		});
	}

	visibleStepButtons(): HTMLElement[] {
		return Array.from(this.deps.stepList.querySelectorAll<HTMLElement>('.step-category[open] .step:not(.hidden) .stepname'));
	}

	private handleFilterInput(): void {
		const filter = document.querySelector<HTMLInputElement>('#filter')?.value.trim().toLowerCase() ?? '';
		const showBuiltin = document.querySelector<HTMLInputElement>('#show-builtin')?.checked ?? true;
		let matches = 0;
		let excluded = 0;

		for (const container of this.categoryContainers.values()) {
			const category = container.closest('details')!;
			let count = 0;
			container.querySelectorAll<HTMLElement>('.step').forEach(step => {
				const name = step.dataset.id!.toLowerCase();
				// Subsequence search keeps shortcuts like "ssn" literal, including punctuation.
				let position = 0;
				for (const character of filter) {
					const index = name.indexOf(character, position);
					if (index === -1) {
						step.classList.add('hidden');
						return;
					}
					position = index + 1;
				}
				const disabled = !showBuiltin && step.classList.contains('builtin');
				step.classList.toggle('hidden', disabled);
				if (disabled) excluded++;
				else count++;
			});

			category.classList.toggle('hidden', !count);
			if (filter && count && !category.open) {
				this.collapsedBeforeSearch.add(category);
				category.open = true;
			}
			matches += count;
		}

		if (!filter) {
			this.collapsedBeforeSearch.forEach(category => category.open = false);
			this.collapsedBeforeSearch.clear();
		}
		this.emptyResults.hidden = matches > 0;
		this.emptyResults.textContent = matches ? '' : excluded
			? 'Enable Built-in to see matching steps.'
			: 'No matching steps. Try a shorter name or clear the search.';
		this.deps.stepList.scrollTop = 0;
	}

	clearFilter(): void {
		const filter = document.querySelector<HTMLInputElement>('#filter');
		if (filter) filter.value = '';
		this.handleFilterInput();
	}
}
