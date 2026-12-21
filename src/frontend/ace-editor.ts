import { isManualEditMode } from './app-state';
import { AceEditorInstance } from './types';

let aceLoaded = false;
let aceLoading: Promise<void> | null = null;

export let blueprintAceEditor: AceEditorInstance = null;
export let historyBlueprintAceEditor: AceEditorInstance = null;
export let viewSourceAceEditor: AceEditorInstance = null;
export let aceEditor: AceEditorInstance = null;
export let aiInstructionsAceEditor: AceEditorInstance = null;

export function getAceTheme(): string {
	const isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
	return isDark ? 'ace/theme/tomorrow_night_bright' : 'ace/theme/textmate';
}

export async function loadAceEditor(): Promise<void> {
	if (aceLoaded) {
		return;
	}
	if (aceLoading) {
		return aceLoading;
	}

	aceLoading = (async () => {
		const loadScript = (src: string) => {
			return new Promise<void>((resolve, reject) => {
				const script = document.createElement('script');
				script.src = src;
				script.onload = () => resolve();
				script.onerror = reject;
				document.head.appendChild(script);
			});
		};

		await loadScript('ace/ace.js');
		await loadScript('ace/theme-textmate.js');
		await loadScript('ace/theme-tomorrow_night_bright.js');
		(window as any).ace.config.set('basePath', 'ace');
		aceLoaded = true;
	})();

	return aceLoading;
}

export function updateAllAceEditorThemes(): void {
	const theme = getAceTheme();
	if (blueprintAceEditor) {
		blueprintAceEditor.setTheme(theme);
	}
	if (historyBlueprintAceEditor) {
		historyBlueprintAceEditor.setTheme(theme);
	}
	if (aceEditor) {
		aceEditor.setTheme(theme);
	}
	if (viewSourceAceEditor) {
		viewSourceAceEditor.setTheme(theme);
	}
	if (aiInstructionsAceEditor) {
		aiInstructionsAceEditor.setTheme(theme);
	}
}

export function updateAceStatusBar(
	editor: AceEditorInstance,
	statusElement: HTMLElement,
	modeName: string
): void {
	const cursor = editor.getCursorPosition();
	const line = cursor.row + 1;
	const col = cursor.column + 1;
	const content = editor.getValue();

	const lines = editor.getSession().getLength();
	const chars = content.length;

	const formatNumber = (num: number) => num.toLocaleString('en-US');

	const selection = editor.getSelectedText();
	const selectionInfo = selection ? `, ${formatNumber(selection.length)} chars selected` : '';

	statusElement.textContent = '';

	const infoSpan = document.createElement('span');
	infoSpan.className = 'status-info';
	infoSpan.textContent = `Ln ${line}, Col ${col} | ${formatNumber(lines)} lines, ${formatNumber(chars)} chars${selectionInfo}`;
	statusElement.appendChild(infoSpan);

	const modeSpan = document.createElement('span');
	modeSpan.className = 'status-mode';
	modeSpan.textContent = modeName;
	statusElement.appendChild(modeSpan);
}

function updateBlueprintStatus(): void {
	const status = document.getElementById('blueprint-status')!;
	status.classList.toggle('active', !!blueprintAceEditor || isManualEditMode.value);
	if (isManualEditMode.value) {
		if (status.querySelector('#resume-compilation-status')) return;
		const resumeButton = document.createElement('button');
		resumeButton.className = 'status-warning';
		resumeButton.id = 'resume-compilation-status';
		resumeButton.textContent = 'Discard edits and resume';
		resumeButton.title = 'Automatic compilation is paused. Discard manual edits and resume.';
		status.replaceChildren(resumeButton);
	} else if (blueprintAceEditor) {
		updateAceStatusBar(blueprintAceEditor, status, 'JSON');
	} else {
		status.replaceChildren();
	}
}

// Programmatic writes must never pause compilation or enter the manual undo history.
let updatingBlueprint = false;

export function setCompiledBlueprint(value: string): void {
	const textarea = document.getElementById('blueprint-compiled') as HTMLTextAreaElement;
	textarea.value = value;
	if (!blueprintAceEditor || blueprintAceEditor.getValue() === value) {
		updateBlueprintStatus();
		return;
	}

	updatingBlueprint = true;
	try {
		blueprintAceEditor.setValue(value, -1);
		blueprintAceEditor.session.getUndoManager().reset();
	} finally {
		updatingBlueprint = false;
	}
}

export function initBlueprintEditor(transformJson: () => void): void {
	const textarea = document.getElementById('blueprint-compiled') as HTMLTextAreaElement;
	const status = document.getElementById('blueprint-status')!;

	// The textarea is editable before Ace is ready and if the scripts fail to load.
	textarea.addEventListener('input', () => {
		isManualEditMode.value = true;
		updateBlueprintStatus();
	});

	function resumeCompilation() {
		if (isManualEditMode.value) {
			isManualEditMode.value = false;
			transformJson();
			updateBlueprintStatus();
		}
		blueprintAceEditor?.blur();
	}
	status.addEventListener('click', event => {
		if ((event.target as HTMLElement).id === 'resume-compilation-status') resumeCompilation();
	});

	const observer = new IntersectionObserver(entries => {
		if (!entries.some(entry => entry.isIntersecting)) return;
		observer.disconnect();
		attachBlueprintAceEditor(textarea, resumeCompilation);
	});
	observer.observe(document.getElementById('blueprint-compiled-wrapper')!);
}

function attachBlueprintAceEditor(textarea: HTMLTextAreaElement, resumeCompilation: () => void): void {
	const container = document.createElement('div');
	container.id = 'blueprint-compiled-ace';

	loadAceEditor().then(() => {
		const wasFocused = document.activeElement === textarea;
		textarea.before(container);
		const editor = (window as any).ace.edit(container, {
			theme: getAceTheme(),
			mode: 'ace/mode/json',
			fontSize: 14,
			showPrintMargin: false,
			wrap: true,
			tabSize: 2,
			useSoftTabs: true,
			highlightActiveLine: false,
			highlightGutterLine: false,
			highlightSelectedWord: false,
			showFoldWidgets: false
		});
		editor.textInput.getElement().setAttribute('aria-label', 'Blueprint JSON');
		editor.renderer.setPadding(12);
		editor.renderer.setScrollMargin(12, 12);
		editor.setValue(textarea.value, -1);
		blueprintAceEditor = editor;
		textarea.style.display = 'none';
		editor.session.on('change', () => {
			if (!updatingBlueprint) {
				isManualEditMode.value = true;
				textarea.value = editor.getValue();
			}
			updateBlueprintStatus();
		});
		editor.session.selection.on('changeCursor', updateBlueprintStatus);
		editor.session.selection.on('changeSelection', updateBlueprintStatus);
		updateBlueprintStatus();

		editor.commands.addCommand({
			name: 'resumeCompilation',
			bindKey: { win: 'Esc', mac: 'Esc' },
			exec: resumeCompilation
		});
		new ResizeObserver(() => editor.resize()).observe(container);
		if (wasFocused) editor.focus();
	}).catch(err => {
		console.error('Failed to load Ace Editor:', err);
		container.remove();
		blueprintAceEditor = null;
		textarea.style.display = '';
		updateBlueprintStatus();
	});
}

export function cleanupHistoryBlueprintAceEditor(): void {
	if (historyBlueprintAceEditor) {
		historyBlueprintAceEditor.destroy();
		const aceContainer = document.getElementById('history-blueprint-ace');
		if (aceContainer) {
			aceContainer.remove();
		}
		historyBlueprintAceEditor = null;
		const textarea = document.getElementById('history-blueprint-view') as HTMLTextAreaElement;
		if (textarea) {
			textarea.style.display = '';
		}
		const statusBar = document.getElementById('history-blueprint-status') as HTMLElement;
		if (statusBar) {
			statusBar.classList.remove('active');
			statusBar.textContent = '';
		}
	}
}

export function initHistoryBlueprintAceEditor(): void {
	if (historyBlueprintAceEditor) {
		historyBlueprintAceEditor.resize();
		return;
	}

	const textarea = document.getElementById('history-blueprint-view') as HTMLTextAreaElement;
	const currentValue = textarea.value;

	loadAceEditor().then(() => {
		const wrapper = document.getElementById('history-blueprint-wrapper') as HTMLElement;
		const container = document.createElement('div');
		container.id = 'history-blueprint-ace';

		wrapper.insertBefore(container, textarea);
		textarea.style.display = 'none';

		historyBlueprintAceEditor = (window as any).ace.edit(container);
		historyBlueprintAceEditor.setTheme(getAceTheme());
		historyBlueprintAceEditor.session.setMode('ace/mode/json');
		historyBlueprintAceEditor.setFontSize(14);
		historyBlueprintAceEditor.setShowPrintMargin(false);
		historyBlueprintAceEditor.session.setUseWrapMode(true);
		historyBlueprintAceEditor.session.setTabSize(2);
		historyBlueprintAceEditor.session.setUseSoftTabs(true);
		historyBlueprintAceEditor.setValue(currentValue, -1);
		historyBlueprintAceEditor.setReadOnly(true);
		historyBlueprintAceEditor.setOptions({
			highlightActiveLine: false,
			highlightGutterLine: false
		});

		const historyBlueprintStatus = document.getElementById('history-blueprint-status') as HTMLElement;
		historyBlueprintStatus.classList.add('active');

		const updateHistoryStatus = () => {
			updateAceStatusBar(historyBlueprintAceEditor, historyBlueprintStatus, 'JSON (Read-only)');
		};

		historyBlueprintAceEditor.getSession().selection.on('changeCursor', updateHistoryStatus);
		historyBlueprintAceEditor.getSession().selection.on('changeSelection', updateHistoryStatus);
		updateHistoryStatus();

		setTimeout(() => {
			if (historyBlueprintAceEditor) {
				historyBlueprintAceEditor.resize();
				historyBlueprintAceEditor.renderer.updateFull();
			}
		}, 0);

		window.addEventListener('resize', () => {
			if (historyBlueprintAceEditor) {
				historyBlueprintAceEditor.resize();
			}
		});
	}).catch(err => {
		console.error('Failed to load Ace Editor for history view:', err);
		textarea.style.display = '';
	});
}

export function initCodeEditorAce(
	linkedTextarea: HTMLTextAreaElement,
	language: string,
	loadCombinedExamples: () => void
): void {
	const dialog = document.getElementById('code-editor') as HTMLDialogElement;
	const editorContainer = document.getElementById('code-editor-container') as HTMLElement;
	editorContainer.textContent = '';

	dialog.showModal();

	const languageMap: Record<string, string> = {
		'php': 'php',
		'markup': 'html',
		'html': 'html',
		'xml': 'xml',
		'css': 'css',
		'javascript': 'javascript',
		'none': 'text',
		'text': 'text'
	};
	const aceMode = languageMap[language] || 'text';

	loadAceEditor().then(() => {
		if (aceEditor) {
			aceEditor.destroy();
		}

		aceEditor = (window as any).ace.edit(editorContainer, {
			mode: `ace/mode/${aceMode}`,
			theme: getAceTheme(),
			fontSize: 14,
			showPrintMargin: false,
			wrap: true,
			value: linkedTextarea.value,
			highlightActiveLine: true,
			highlightGutterLine: true
		});

		aceEditor.getSession().on('change', () => {
			linkedTextarea.value = aceEditor.getValue();
			loadCombinedExamples();
		});

		const codeEditorStatus = document.getElementById('code-editor-status') as HTMLElement;
		const modeDisplayName: Record<string, string> = {
			'php': 'PHP',
			'html': 'HTML',
			'xml': 'XML',
			'css': 'CSS',
			'javascript': 'JavaScript',
			'text': 'Plain Text'
		};
		const displayName = modeDisplayName[aceMode] || aceMode.toUpperCase();

		const updateCodeEditorStatus = () => {
			updateAceStatusBar(aceEditor, codeEditorStatus, displayName);
		};

		aceEditor.getSession().selection.on('changeCursor', updateCodeEditorStatus);
		aceEditor.getSession().selection.on('changeSelection', updateCodeEditorStatus);
		updateCodeEditorStatus();

		setTimeout(() => {
			if (aceEditor) {
				aceEditor.resize();
				aceEditor.renderer.updateFull();
				aceEditor.focus();
			}
		}, 0);
	});
}

export function initViewSourceAceEditor(sourceUrl: string): void {
	const dialog = document.getElementById('view-source') as HTMLDialogElement;
	const fileName = sourceUrl.split('/').slice(-1)[0];
	const stepName = fileName.replace(/\.ts$/, '');
	dialog.querySelector('h2')!.textContent = fileName;

	const docsLink = dialog.querySelector('#view-source-docs') as HTMLAnchorElement;
	const docsUrl = `https://github.com/akirk/playground-step-library/blob/main/docs/steps/${stepName}.md`;
	docsLink.href = docsUrl;
	docsLink.style.display = '';

	Promise.all([loadAceEditor(), fetch(sourceUrl)])
		.then(([_, response]) => {
			if (!response.ok) {
				throw new Error('Failed to load source file');
			}
			return response.text();
		})
		.then(sourceCode => {
			if (!viewSourceAceEditor) {
				viewSourceAceEditor = (window as any).ace.edit('view-source-editor');
				viewSourceAceEditor.setTheme(getAceTheme());
				viewSourceAceEditor.session.setMode('ace/mode/typescript');
				viewSourceAceEditor.setFontSize(14);
				viewSourceAceEditor.setShowPrintMargin(false);
				viewSourceAceEditor.setReadOnly(true);
				viewSourceAceEditor.session.setUseWrapMode(true);

				const viewSourceStatus = document.getElementById('view-source-status') as HTMLElement;
				viewSourceStatus.classList.add('active');

				const updateViewSourceStatus = () => {
					updateAceStatusBar(viewSourceAceEditor, viewSourceStatus, 'TypeScript (Read-only)');
				};

				viewSourceAceEditor.getSession().selection.on('changeCursor', updateViewSourceStatus);
				viewSourceAceEditor.getSession().selection.on('changeSelection', updateViewSourceStatus);
			}

			viewSourceAceEditor.setValue(sourceCode, -1);

			const viewSourceStatus = document.getElementById('view-source-status') as HTMLElement;
			const updateViewSourceStatus = () => {
				updateAceStatusBar(viewSourceAceEditor, viewSourceStatus, 'TypeScript (Read-only)');
			};
			updateViewSourceStatus();

			document.body.classList.add('dialog-open');
			dialog.showModal();
		})
		.catch(error => {
			console.error('Error loading source:', error);
			alert('Failed to load source file: ' + error.message);
		});
}

export function cleanupAceEditor(): void {
	if (aceEditor) {
		aceEditor.destroy();
		aceEditor = null;
	}
}

export function setBlueprintAceValue(value: string): void {
	if (blueprintAceEditor) {
		blueprintAceEditor.setValue(value, -1);
	}
}

export function initAIInstructionsAceEditor(content: string): void {
	const textarea = document.getElementById('ai-instructions-content') as HTMLTextAreaElement;
	const wrapper = document.getElementById('ai-instructions-content-wrapper') as HTMLElement;

	loadAceEditor().then(() => {
		if (aiInstructionsAceEditor) {
			aiInstructionsAceEditor.setValue(content, -1);
			aiInstructionsAceEditor.resize();
			return;
		}

		const container = document.createElement('div');
		container.id = 'ai-instructions-ace';

		wrapper.insertBefore(container, textarea);
		textarea.style.display = 'none';

		aiInstructionsAceEditor = (window as any).ace.edit(container);
		aiInstructionsAceEditor.setTheme(getAceTheme());
		aiInstructionsAceEditor.session.setMode('ace/mode/markdown');
		aiInstructionsAceEditor.setFontSize(14);
		aiInstructionsAceEditor.setShowPrintMargin(false);
		aiInstructionsAceEditor.session.setUseWrapMode(true);
		aiInstructionsAceEditor.session.setTabSize(2);
		aiInstructionsAceEditor.session.setUseSoftTabs(true);
		aiInstructionsAceEditor.setValue(content, -1);
		aiInstructionsAceEditor.setOptions({
			highlightActiveLine: true,
			highlightGutterLine: true
		});

		const statusBar = document.getElementById('ai-instructions-status') as HTMLElement;
		if (statusBar) {
			statusBar.classList.add('active');

			const updateStatus = () => {
				updateAceStatusBar(aiInstructionsAceEditor, statusBar, 'Markdown');
			};

			aiInstructionsAceEditor.getSession().selection.on('changeCursor', updateStatus);
			aiInstructionsAceEditor.getSession().selection.on('changeSelection', updateStatus);
			updateStatus();
		}

		setTimeout(() => {
			if (aiInstructionsAceEditor) {
				aiInstructionsAceEditor.resize();
				aiInstructionsAceEditor.renderer.updateFull();
			}
		}, 0);
	}).catch(err => {
		console.error('Failed to load Ace Editor for AI instructions:', err);
		textarea.style.display = '';
		textarea.value = content;
	});
}

export function getAIInstructionsValue(): string {
	if (aiInstructionsAceEditor) {
		return aiInstructionsAceEditor.getValue();
	}
	const textarea = document.getElementById('ai-instructions-content') as HTMLTextAreaElement;
	return textarea ? textarea.value : '';
}

export function cleanupAIInstructionsAceEditor(): void {
	if (aiInstructionsAceEditor) {
		aiInstructionsAceEditor.destroy();
		const aceContainer = document.getElementById('ai-instructions-ace');
		if (aceContainer) {
			aceContainer.remove();
		}
		aiInstructionsAceEditor = null;
		const textarea = document.getElementById('ai-instructions-content') as HTMLTextAreaElement;
		if (textarea) {
			textarea.style.display = '';
		}
		const statusBar = document.getElementById('ai-instructions-status') as HTMLElement;
		if (statusBar) {
			statusBar.classList.remove('active');
			statusBar.textContent = '';
		}
	}
}
