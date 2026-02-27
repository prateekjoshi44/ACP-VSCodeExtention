import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { exec } from 'child_process';

let isPlaying = false;

export function activate(context: vscode.ExtensionContext) {
	// Path to your sound file (place it in the extension's `media/` folder)
	const soundPath = path.join(context.extensionPath, 'media', 'error.wav');

	// Watch the output channel / diagnostics for errors
	const diagnosticListener = vscode.languages.onDidChangeDiagnostics((e) => {
		for (const uri of e.uris) {
			const diagnostics = vscode.languages.getDiagnostics(uri);
			const hasError = diagnostics.some(
				(d) => d.severity === vscode.DiagnosticSeverity.Error
			);

			if (hasError) {
				playSound(soundPath);
				break; // Play once per change event
			}
		}
	});

	context.subscriptions.push(diagnosticListener);
}

export function playSound(soundPath: string) {
	if (!fs.existsSync(soundPath)) {
		vscode.window.showWarningMessage(`Sound file not found: ${soundPath}`);
		return;
	}

	// Prevent overlapping sounds
	if (isPlaying) {
		return;
	}

	isPlaying = true;
	const command = getPlayCommand(soundPath);

	exec(command, (error) => {
		isPlaying = false;
		if (error) {
			vscode.window.showWarningMessage(`Failed to play sound: ${error.message}`);
		}
	});
}

export function getPlayCommand(soundPath: string): string {
	switch (process.platform) {
		case 'darwin':
			return `afplay "${soundPath}"`;
		case 'win32':
			return `powershell -c "(New-Object System.Media.SoundPlayer '${soundPath}').PlaySync()"`;
		default: // Linux
			return `aplay "${soundPath}" || paplay "${soundPath}"`;
	}
}

export function deactivate() { }

