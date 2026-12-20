/**
 * Wizard Module
 *
 * Handles wizard-mode UI for building WordPress Playground blueprints interactively.
 */

import { StepDefinition, WizardState } from './types';
import { showCallbacks } from './app-state';
import { createStep } from './step-renderer';
import { blueprintEventBus } from './blueprint-event-bus';

export interface WizardDependencies {
	customSteps: Record<string, StepDefinition>;
	setBlueprintValue: (value: string) => void;
	createStep?: (name: string, data: StepDefinition, showCallbacks: any) => HTMLElement;
	showCallbacks?: any;
	blueprintSteps?: HTMLElement;
}

let wizardDeps: WizardDependencies | null = null;

const wizardState: WizardState = {
	currentStep: 1,
	totalSteps: 4,
	selectedSteps: [],
	selectedPlugins: [],
	selectedThemes: [],
	projectTitle: '',
	projectDescription: '',
	stepConfigurations: {}
};

const step2SelectedSteps: string[] = [];

const stepCategories = {
	'wizard-content-steps': ['addPage', 'addPost', 'addMedia', 'importWxr'],
	'wizard-config-steps': ['createUser', 'login', 'setSiteName', 'setLandingPage', 'setSiteOption'],
	'wizard-advanced-steps': ['addFilter', 'runPHP']
};

export function getWizardState(): WizardState {
	return { ...wizardState };
}

export function initWizard(dependencies?: WizardDependencies): void {
	if (dependencies) {
		wizardDeps = dependencies;
	}

	setupWizardEventListeners();
	populateWizardStepCards();
}

function populateWizardStepCards(): void {
	if (!wizardDeps) return;

	Object.entries(stepCategories).forEach(([category, steps]) => {
		const step2Container = document.getElementById(category);
		if (!step2Container) return;
		step2Container.replaceChildren();

		steps.forEach(stepName => {
			const stepData = wizardDeps!.customSteps[stepName];
			if (!stepData) return;

			const card = document.createElement('button');
			card.setAttribute('aria-pressed', 'false');
			card.className = 'wizard-step-card';
			card.dataset.step = stepName;
			card.dataset.wizardStep = '2';

			const title = document.createElement('strong');
			title.textContent = stepData.name || stepName;
			card.appendChild(title);

			if (stepData.description) {
				const description = document.createElement('span');
				description.textContent = stepData.description;
				card.appendChild(description);
			}

			card.addEventListener('click', () => {
				toggleWizardStepSelection(stepName, 2, card);
			});

			step2Container.appendChild(card);
		});
	});
}

function toggleWizardStepSelection(stepName: string, wizardStep: number, card: HTMLElement): void {
	const isSelected = card.classList.contains('selected');
	card.setAttribute('aria-pressed', String(!isSelected));

	if (isSelected) {
		card.classList.remove('selected');
		if (wizardStep === 1) {
			wizardState.selectedSteps = wizardState.selectedSteps.filter(s => s !== stepName);
			updateWizardSelectedList();
		} else if (wizardStep === 2) {
			const index = step2SelectedSteps.indexOf(stepName);
			if (index > -1) {
				step2SelectedSteps.splice(index, 1);
			}
			updateWizardSelectedList2();
		}
		delete wizardState.stepConfigurations[stepName];
	} else {
		card.classList.add('selected');
		if (wizardStep === 1) {
			if (!wizardState.selectedSteps.includes(stepName)) {
				wizardState.selectedSteps.push(stepName);
			}
			updateWizardSelectedList();
		} else if (wizardStep === 2) {
			if (!step2SelectedSteps.includes(stepName)) {
				step2SelectedSteps.push(stepName);
			}
			updateWizardSelectedList2();
		}
	}
}

export function addWizardPlugin(): void {
	const input = document.getElementById('plugin-url-input') as HTMLInputElement;
	if (!input) return;

	const url = input.value.trim();
	if (!url) return;

	if (!wizardState.selectedPlugins.includes(url)) {
		wizardState.selectedPlugins.push(url);
		updateWizardPluginList();
	}

	input.value = '';
}

export function addWizardTheme(): void {
	const input = document.getElementById('theme-url-input') as HTMLInputElement;
	if (!input) return;

	const url = input.value.trim();
	if (!url) return;

	if (!wizardState.selectedThemes.includes(url)) {
		wizardState.selectedThemes.push(url);
		updateWizardThemeList();
	}

	input.value = '';
}

export function removeWizardPlugin(index: number): void {
	wizardState.selectedPlugins.splice(index, 1);
	updateWizardPluginList();
}

export function removeWizardTheme(index: number): void {
	wizardState.selectedThemes.splice(index, 1);
	updateWizardThemeList();
}

export function updateWizardPluginList(): void {
	const container = document.getElementById('wizard-selected-plugins');
	if (!container) return;

	container.innerHTML = '';

	if (wizardState.selectedPlugins.length === 0) {
		const emptyMsg = document.createElement('p');
		emptyMsg.style.color = 'var(--text-muted)';
		emptyMsg.style.fontStyle = 'italic';
		emptyMsg.textContent = 'No plugins added yet';
		container.appendChild(emptyMsg);
		return;
	}

	wizardState.selectedPlugins.forEach((pluginUrl, index) => {
		const item = document.createElement('div');
		item.className = 'wizard-selected-item';

		const urlSpan = document.createElement('span');
		urlSpan.textContent = pluginUrl;
		item.appendChild(urlSpan);

		const removeBtn = document.createElement('button');
		removeBtn.setAttribute('aria-label', 'Remove ' + item.textContent);
		removeBtn.className = 'remove';
		removeBtn.textContent = '×';
		removeBtn.onclick = () => removeWizardPlugin(index);
		item.appendChild(removeBtn);

		container.appendChild(item);
	});
}

export function updateWizardThemeList(): void {
	const container = document.getElementById('wizard-selected-themes');
	if (!container) return;

	container.innerHTML = '';

	if (wizardState.selectedThemes.length === 0) {
		const emptyMsg = document.createElement('p');
		emptyMsg.style.color = 'var(--text-muted)';
		emptyMsg.style.fontStyle = 'italic';
		emptyMsg.textContent = 'No themes added yet';
		container.appendChild(emptyMsg);
		return;
	}

	wizardState.selectedThemes.forEach((themeUrl, index) => {
		const item = document.createElement('div');
		item.className = 'wizard-selected-item';

		const urlSpan = document.createElement('span');
		urlSpan.textContent = themeUrl;
		item.appendChild(urlSpan);

		const removeBtn = document.createElement('button');
		removeBtn.setAttribute('aria-label', 'Remove ' + item.textContent);
		removeBtn.className = 'remove';
		removeBtn.textContent = '×';
		removeBtn.onclick = () => removeWizardTheme(index);
		item.appendChild(removeBtn);

		container.appendChild(item);
	});
}

function updateWizardSelectedList(): void {
	const container = document.getElementById('wizard-selected-list');
	if (!container) return;

	container.innerHTML = '';

	if (wizardState.selectedSteps.length === 0) {
		const emptyMsg = document.createElement('p');
		emptyMsg.style.color = 'var(--text-muted)';
		emptyMsg.style.fontStyle = 'italic';
		emptyMsg.textContent = 'No steps selected';
		container.appendChild(emptyMsg);
		return;
	}

	if (!wizardDeps) return;

	wizardState.selectedSteps.forEach(stepName => {
		const item = document.createElement('div');
		item.className = 'wizard-selected-item';

		const stepData = wizardDeps!.customSteps[stepName];
		const name = stepData?.name || stepName;

		const nameSpan = document.createElement('span');
		nameSpan.textContent = name;
		item.appendChild(nameSpan);

		const removeBtn = document.createElement('button');
		removeBtn.setAttribute('aria-label', 'Remove ' + item.textContent);
		removeBtn.className = 'remove';
		removeBtn.textContent = '×';
		removeBtn.onclick = () => {
			(window as any).removeWizardStep(stepName, 1);
		};
		item.appendChild(removeBtn);

		container.appendChild(item);
	});
}

function updateWizardSelectedList2(): void {
	const container = document.getElementById('wizard-selected-list-2');
	if (!container) return;

	container.innerHTML = '';

	if (step2SelectedSteps.length === 0) {
		const emptyMsg = document.createElement('p');
		emptyMsg.style.color = 'var(--text-muted)';
		emptyMsg.style.fontStyle = 'italic';
		emptyMsg.textContent = 'No additional features selected';
		container.appendChild(emptyMsg);
		return;
	}

	if (!wizardDeps) return;

	step2SelectedSteps.forEach(stepName => {
		const item = document.createElement('div');
		item.className = 'wizard-selected-item';

		const stepData = wizardDeps!.customSteps[stepName];
		const name = stepData?.name || stepName;

		const nameSpan = document.createElement('span');
		nameSpan.textContent = name;
		item.appendChild(nameSpan);

		const removeBtn = document.createElement('button');
		removeBtn.setAttribute('aria-label', 'Remove ' + item.textContent);
		removeBtn.className = 'remove';
		removeBtn.textContent = '×';
		removeBtn.onclick = () => {
			(window as any).removeWizardStep(stepName, 2);
		};
		item.appendChild(removeBtn);

		container.appendChild(item);
	});
}

export function removeWizardStep(stepName: string, wizardStep: number): void {
	if (wizardStep === 1) {
		wizardState.selectedSteps = wizardState.selectedSteps.filter(s => s !== stepName);
		updateWizardSelectedList();
	} else if (wizardStep === 2) {
		const index = step2SelectedSteps.indexOf(stepName);
		if (index > -1) {
			step2SelectedSteps.splice(index, 1);
		}
		updateWizardSelectedList2();
	}

	delete wizardState.stepConfigurations[stepName];

	const card = document.querySelector(`[data-step="${stepName}"][data-wizard-step="${wizardStep}"]`);
	if (card) {
		card.classList.remove('selected');
		card.setAttribute('aria-pressed', 'false');
	}
}

function goToWizardStep(stepNumber: number): void {
	const currentStepEl = document.getElementById(`wizard-step-${wizardState.currentStep}`);
	if (currentStepEl) {
		currentStepEl.style.display = 'none';
	}

	wizardState.currentStep = stepNumber;

	const newStepEl = document.getElementById(`wizard-step-${wizardState.currentStep}`);
	if (newStepEl) {
		newStepEl.style.display = 'block';
		const heading = newStepEl.querySelector('h2');
		if (heading) {
			heading.tabIndex = -1;
			heading.focus({ preventScroll: true });
		}
		document.getElementById('wizard-content')!.scrollTop = 0;
	}

	updateWizardProgress();
	updateWizardNavigation();

	if (stepNumber === 3) {
		generateStepConfigurations();
	} else if (stepNumber === 4) {
		generateWizardSummary();
	}
}

function updateWizardProgress(): void {
	document.querySelectorAll('.wizard-step-indicator').forEach((indicator, index) => {
		const stepNum = index + 1;
		indicator.classList.remove('active', 'completed');
		indicator.toggleAttribute('disabled', stepNum > wizardState.currentStep + 1);
		indicator.setAttribute('aria-current', stepNum === wizardState.currentStep ? 'step' : 'false');

		if (stepNum < wizardState.currentStep) {
			indicator.classList.add('completed');
		} else if (stepNum === wizardState.currentStep) {
			indicator.classList.add('active');
		}
	});

	const currentStepDisplay = document.getElementById('wizard-current-step');
	if (currentStepDisplay) {
		currentStepDisplay.textContent = wizardState.currentStep.toString();
	}
}

function updateWizardNavigation(): void {
	const prevBtn = document.getElementById('wizard-prev') as HTMLButtonElement;
	const nextBtn = document.getElementById('wizard-next') as HTMLButtonElement;
	const finishBtn = document.getElementById('wizard-finish') as HTMLButtonElement;

	if (prevBtn) {
		prevBtn.disabled = wizardState.currentStep === 1;
	}

	if (wizardState.currentStep === wizardState.totalSteps) {
		if (nextBtn) nextBtn.style.display = 'none';
		if (finishBtn) finishBtn.style.display = 'inline-flex';
	} else {
		if (nextBtn) nextBtn.style.display = 'inline-flex';
		if (finishBtn) finishBtn.style.display = 'none';
	}
}

function generateStepConfigurations(): void {
	const container = document.getElementById('wizard-configuration-area');
	if (!container || !wizardDeps) return;

	container.innerHTML = '';

	const allSelectedSteps = [...wizardState.selectedSteps, ...step2SelectedSteps];

	if (allSelectedSteps.length === 0) {
		const emptyMsg = document.createElement('p');
		emptyMsg.style.color = 'var(--text-muted)';
		emptyMsg.style.fontStyle = 'italic';
		emptyMsg.textContent = 'No items to configure. All set!';
		container.appendChild(emptyMsg);
		return;
	}

	allSelectedSteps.forEach(stepName => {
		const stepData = wizardDeps!.customSteps[stepName];
		if (!stepData || !stepData.vars) return;

		const configCard = document.createElement('div');
		configCard.className = 'wizard-config-step';

		const title = document.createElement('h4');
		title.textContent = stepData.description || stepName;
		configCard.appendChild(title);

		const form = document.createElement('div');
		form.className = 'wizard-form-group';

		const values = wizardState.stepConfigurations[stepName] ??= {};
		stepData.vars.forEach(varConfig => {
			if (varConfig.deprecated || varConfig.type === 'button') return;
			const varName = varConfig.name;
			const formGroup = document.createElement('div');
			formGroup.className = 'wizard-form-group';

			const label = document.createElement('label');
			label.textContent = varConfig.description || varConfig.label || varName;
			formGroup.appendChild(label);

			let input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

			if (varConfig.type === 'textarea') {
				input = document.createElement('textarea');
			} else if (varConfig.type === 'select') {
				input = document.createElement('select');
				if (varConfig.options) {
					varConfig.options.forEach((option: string) => {
						const optElement = document.createElement('option');
						optElement.value = option;
						optElement.textContent = option;
						input.appendChild(optElement);
					});
				}
			} else {
				input = document.createElement('input');
				input.type = varConfig.type === 'boolean' ? 'checkbox' : varConfig.type || 'text';
			}

			input.name = varName;
			input.id = `wizard-${stepName}-${varName}`;
			label.htmlFor = input.id;
			const value = values[varName] ?? varConfig.default ?? varConfig.samples?.[0] ?? input.value;
			if (input instanceof HTMLInputElement && input.type === 'checkbox') {
				input.checked = value === true || value === 'true';
			} else {
				input.value = String(value);
			}
			const save = () => {
				values[varName] = input instanceof HTMLInputElement && input.type === 'checkbox'
					? input.checked : input.value;
			};
			save();
			input.addEventListener('input', save);
			formGroup.appendChild(input);
			form.appendChild(formGroup);
		});

		configCard.appendChild(form);
		container.appendChild(configCard);
	});
}

function generateWizardSummary(): void {
	const summarySection = document.getElementById('wizard-summary-all');
	if (!summarySection || !wizardDeps) return;

	summarySection.innerHTML = '';

	if (wizardState.selectedPlugins.length > 0) {
		const pluginsHeader = document.createElement('p');
		const strong = document.createElement('strong');
		strong.textContent = 'Plugins:';
		pluginsHeader.appendChild(strong);
		summarySection.appendChild(pluginsHeader);

		const pluginsList = document.createElement('ul');
		wizardState.selectedPlugins.forEach(pluginUrl => {
			const li = document.createElement('li');
			const code = document.createElement('code');
			code.textContent = pluginUrl;
			li.appendChild(code);
			pluginsList.appendChild(li);
		});
		summarySection.appendChild(pluginsList);
	}

	if (wizardState.selectedThemes.length > 0) {
		const themesHeader = document.createElement('p');
		const strong = document.createElement('strong');
		strong.textContent = 'Themes:';
		themesHeader.appendChild(strong);
		summarySection.appendChild(themesHeader);

		const themesList = document.createElement('ul');
		wizardState.selectedThemes.forEach(themeUrl => {
			const li = document.createElement('li');
			const code = document.createElement('code');
			code.textContent = themeUrl;
			li.appendChild(code);
			themesList.appendChild(li);
		});
		summarySection.appendChild(themesList);
	}

	if (step2SelectedSteps.length > 0) {
		const featuresHeader = document.createElement('p');
		const strong = document.createElement('strong');
		strong.textContent = 'Additional Features:';
		featuresHeader.appendChild(strong);
		summarySection.appendChild(featuresHeader);

		const featuresList = document.createElement('ul');
		step2SelectedSteps.forEach(stepName => {
			const stepData = wizardDeps!.customSteps[stepName];
			const li = document.createElement('li');
			li.textContent = stepData?.name || stepName;
			featuresList.appendChild(li);
		});
		summarySection.appendChild(featuresList);
	}

	if (wizardState.selectedPlugins.length === 0 &&
		wizardState.selectedThemes.length === 0 &&
		step2SelectedSteps.length === 0) {
		const emptyMsg = document.createElement('p');
		emptyMsg.style.color = 'var(--text-muted)';
		emptyMsg.style.fontStyle = 'italic';
		emptyMsg.textContent = 'A basic WordPress installation with no additional plugins or features.';
		summarySection.appendChild(emptyMsg);
	}

	const finalBlueprint = generateFinalBlueprint();
	const blueprintDisplay = document.getElementById('wizard-final-blueprint') as HTMLTextAreaElement;
	if (blueprintDisplay) {
		blueprintDisplay.value = JSON.stringify(finalBlueprint, null, 2);
	}
}

function generateFinalBlueprint(): any {
	const blueprint: any = {
		landingPage: '/wp-admin/',
		steps: []
	};

	if (wizardState.projectTitle) {
		blueprint.meta = {
			title: wizardState.projectTitle
		};
		if (wizardState.projectDescription) {
			blueprint.meta.description = wizardState.projectDescription;
		}
	}

	wizardState.selectedPlugins.forEach(pluginUrl => {
		blueprint.steps.push({
			step: 'installPlugin',
			vars: {
				url: pluginUrl
			}
		});
	});

	wizardState.selectedThemes.forEach(themeUrl => {
		blueprint.steps.push({
			step: 'installTheme',
			vars: {
				url: themeUrl
			}
		});
	});

	step2SelectedSteps.forEach(stepName => {
		const stepConfig: any = {
			step: stepName
		};

		if (wizardState.stepConfigurations[stepName]) {
			const vars: Record<string, any> = {};
			Object.keys(wizardState.stepConfigurations[stepName]).forEach(varName => {
				const value = wizardState.stepConfigurations[stepName][varName];
				if (value !== '' && value !== null && value !== undefined) {
					vars[varName] = value;
				}
			});

			if (Object.keys(vars).length > 0) {
				stepConfig.vars = vars;
			}
		}

		blueprint.steps.push(stepConfig);
	});

	return blueprint;
}

function setupWizardEventListeners(): void {
	const wizard = document.getElementById('wizard-container') as HTMLDialogElement;
	document.getElementById('wizard-mode-toggle')?.addEventListener('click', () => {
		resetWizardState();
		wizard.showModal();
		document.getElementById('plugin-url-input')?.focus();
	});

	// Exiting must not replace the builder's existing steps with an unfinished draft.
	document.getElementById('wizard-close')?.addEventListener('click', () => wizard.close());

	const wizardPrev = document.getElementById('wizard-prev');
	if (wizardPrev) {
		wizardPrev.addEventListener('click', () => {
			if (wizardState.currentStep > 1) {
				goToWizardStep(wizardState.currentStep - 1);
			}
		});
	}

	const wizardNext = document.getElementById('wizard-next');
	if (wizardNext) {
		wizardNext.addEventListener('click', () => {
			if (validateWizardStep()) {
				if (wizardState.currentStep < wizardState.totalSteps) {
					goToWizardStep(wizardState.currentStep + 1);
				}
			}
		});
	}

	const wizardFinish = document.getElementById('wizard-finish');
	if (wizardFinish) {
		wizardFinish.addEventListener('click', () => {
			finishWizard();
		});
	}

	const wizardProgress = document.getElementById('wizard-progress');
	if (wizardProgress) {
		wizardProgress.addEventListener('click', (e) => {
			const indicator = (e.target as HTMLElement).closest('.wizard-step-indicator');
			if (indicator) {
				const targetStep = parseInt((indicator as HTMLElement).dataset.step || '1', 10);
				if (targetStep <= wizardState.currentStep || targetStep === wizardState.currentStep + 1) {
					goToWizardStep(targetStep);
				}
			}
		});
	}

	const addPluginBtn = document.getElementById('add-plugin-btn');
	if (addPluginBtn) {
		addPluginBtn.addEventListener('click', addWizardPlugin);
	}

	const addThemeBtn = document.getElementById('add-theme-btn');
	if (addThemeBtn) {
		addThemeBtn.addEventListener('click', addWizardTheme);
	}

	['plugin-url-input', 'theme-url-input'].forEach(inputId => {
		const input = document.getElementById(inputId) as HTMLInputElement;
		if (!input) return;

		input.addEventListener('keydown', event => {
			if (event.key !== 'Enter') return;
			event.preventDefault();
			if (inputId === 'plugin-url-input') addWizardPlugin();
			else addWizardTheme();
		});
	});

	const wizardTitle = document.getElementById('wizard-title') as HTMLInputElement;
	if (wizardTitle) {
		wizardTitle.addEventListener('input', (e) => {
			wizardState.projectTitle = (e.target as HTMLInputElement).value;
			const preview = document.getElementById('wizard-final-blueprint') as HTMLTextAreaElement;
			preview.value = JSON.stringify(generateFinalBlueprint(), null, 2);
		});
	}
}

function validateWizardStep(): boolean {
	return true;
}

function applyWizardToMainInterface(): void {
	if (!wizardDeps) return;

	const finalBlueprint = generateFinalBlueprint();

	const titleInput = document.getElementById('title') as HTMLInputElement;
	if (titleInput) {
		titleInput.value = wizardState.projectTitle || '';
	}

	const blueprintSteps = document.getElementById('blueprint-steps');
	if (blueprintSteps) {
		blueprintSteps.replaceChildren();

		finalBlueprint.steps.forEach((stepConfig: any) => {
			if (wizardDeps!.customSteps[stepConfig.step]) {
				const stepData = wizardDeps!.customSteps[stepConfig.step];
				const stepElement = createStep(
					stepData.name || stepConfig.step,
					stepData,
					showCallbacks
				);

				stepElement.removeAttribute('id');
				if (stepConfig.vars) {
					Object.keys(stepConfig.vars).forEach(varName => {
						const input = stepElement.querySelector(`[name="${varName}"]`) as HTMLInputElement;
						if (input) {
							if (input.type === 'checkbox') {
								input.checked = stepConfig.vars[varName];
							} else {
								input.value = stepConfig.vars[varName];
							}
						}
					});
				}

				blueprintSteps.appendChild(stepElement);
			}
		});
	}

	wizardDeps.setBlueprintValue(JSON.stringify(finalBlueprint, null, '\t'));

	// Emit blueprint:updated event instead of calling loadCombinedExamples directly
	blueprintEventBus.emit('blueprint:updated');
}

export function finishWizard(): void {
	applyWizardToMainInterface();

	(document.getElementById('wizard-container') as HTMLDialogElement).close();
	resetWizardState();
}

export function resetWizardState(): void {
	wizardState.currentStep = 1;
	wizardState.selectedSteps = [];
	wizardState.selectedPlugins = [];
	wizardState.selectedThemes = [];
	step2SelectedSteps.length = 0;
	wizardState.projectTitle = '';
	wizardState.projectDescription = '';
	wizardState.stepConfigurations = {};

	const wizardTitle = document.getElementById('wizard-title') as HTMLInputElement;
	if (wizardTitle) wizardTitle.value = '';

	const pluginInput = document.getElementById('plugin-url-input') as HTMLInputElement;
	if (pluginInput) pluginInput.value = '';

	const themeInput = document.getElementById('theme-url-input') as HTMLInputElement;
	if (themeInput) themeInput.value = '';

	document.querySelectorAll('.wizard-step-card').forEach(card => {
		card.classList.remove('selected');
		card.setAttribute('aria-pressed', 'false');
	});

	updateWizardPluginList();
	updateWizardThemeList();
	updateWizardSelectedList2();
	updateWizardProgress();
	updateWizardNavigation();

	document.querySelectorAll('.wizard-step').forEach((step, index) => {
		(step as HTMLElement).style.display = index === 0 ? 'block' : 'none';
	});
}
