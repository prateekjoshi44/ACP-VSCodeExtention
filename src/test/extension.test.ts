import * as assert from 'assert';
import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { getPlayCommand, playSound } from '../extension';

suite('Extension Test Suite', () => {

	// ── getPlayCommand ──────────────────────────────────────────────

	suite('getPlayCommand', () => {
		const fakePath = '/some/path/to/error.mp3';

		test('should return a non-empty string command', () => {
			const cmd = getPlayCommand(fakePath);
			assert.strictEqual(typeof cmd, 'string');
			assert.ok(cmd.length > 0, 'Command should not be empty');
		});

		test('should include the sound file path in the command', () => {
			const cmd = getPlayCommand(fakePath);
			assert.ok(
				cmd.includes(fakePath),
				`Command "${cmd}" should contain the sound path "${fakePath}"`
			);
		});

		test('should return a platform-appropriate command', () => {
			const cmd = getPlayCommand(fakePath);
			switch (process.platform) {
				case 'darwin':
					assert.ok(cmd.startsWith('afplay'), 'macOS command should use afplay');
					break;
				case 'win32':
					assert.ok(cmd.includes('SoundPlayer'), 'Windows command should use SoundPlayer');
					break;
				default:
					assert.ok(
						cmd.includes('aplay') || cmd.includes('paplay'),
						'Linux command should use aplay or paplay'
					);
					break;
			}
		});
	});

	// ── playSound ───────────────────────────────────────────────────

	suite('playSound', () => {
		test('should not throw when the sound file does not exist', () => {
			const nonExistentPath = path.join(__dirname, 'does_not_exist.mp3');
			// playSound gracefully shows a warning instead of throwing
			assert.doesNotThrow(() => playSound(nonExistentPath));
		});

		test('should not throw when the sound file exists', () => {
			// Create a tiny temp file to satisfy the fs.existsSync check
			const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kyu-test-'));
			const tmpFile = path.join(tmpDir, 'test.mp3');
			fs.writeFileSync(tmpFile, 'fake-audio-content');

			try {
				assert.doesNotThrow(() => playSound(tmpFile));
			} finally {
				fs.unlinkSync(tmpFile);
				fs.rmdirSync(tmpDir);
			}
		});
	});

	// ── activate / diagnostic listener ──────────────────────────────

	suite('Diagnostic Listener', () => {
		const testFileUri = vscode.Uri.parse('untitled:test-file.ts');

		test('onDidChangeDiagnostics fires when error diagnostics are added', async () => {
			const collection = vscode.languages.createDiagnosticCollection('test-errors');

			let diagnosticChangeFired = false;
			const disposable = vscode.languages.onDidChangeDiagnostics((e) => {
				for (const uri of e.uris) {
					if (uri.toString() === testFileUri.toString()) {
						diagnosticChangeFired = true;
					}
				}
			});

			const range = new vscode.Range(0, 0, 0, 5);
			const diag = new vscode.Diagnostic(range, 'Test error', vscode.DiagnosticSeverity.Error);
			collection.set(testFileUri, [diag]);

			// Wait for the event to propagate
			await new Promise((r) => setTimeout(r, 500));

			assert.ok(diagnosticChangeFired, 'onDidChangeDiagnostics should fire for errors');

			disposable.dispose();
			collection.clear();
			collection.dispose();
		});

		test('getDiagnostics returns errors after they are set', () => {
			const collection = vscode.languages.createDiagnosticCollection('test-get-diag');
			const range = new vscode.Range(0, 0, 0, 5);
			const errorDiag = new vscode.Diagnostic(
				range, 'Some error', vscode.DiagnosticSeverity.Error
			);
			collection.set(testFileUri, [errorDiag]);

			const diagnostics = vscode.languages.getDiagnostics(testFileUri);
			const hasError = diagnostics.some(
				(d) => d.severity === vscode.DiagnosticSeverity.Error
			);

			assert.ok(hasError, 'Should find error diagnostics');

			collection.clear();
			collection.dispose();
		});

		test('getDiagnostics does NOT report errors when only warnings exist', () => {
			const collection = vscode.languages.createDiagnosticCollection('test-warn-only');
			const range = new vscode.Range(0, 0, 0, 5);
			const warningDiag = new vscode.Diagnostic(
				range, 'Some warning', vscode.DiagnosticSeverity.Warning
			);
			collection.set(testFileUri, [warningDiag]);

			const diagnostics = vscode.languages.getDiagnostics(testFileUri);
			const hasError = diagnostics.some(
				(d) => d.severity === vscode.DiagnosticSeverity.Error
			);

			assert.ok(!hasError, 'Should NOT find error diagnostics when only warnings exist');

			collection.clear();
			collection.dispose();
		});

		test('clearing diagnostics removes errors', () => {
			const collection = vscode.languages.createDiagnosticCollection('test-clear');
			const range = new vscode.Range(0, 0, 0, 5);
			const errorDiag = new vscode.Diagnostic(
				range, 'Temp error', vscode.DiagnosticSeverity.Error
			);
			collection.set(testFileUri, [errorDiag]);

			collection.clear();

			const diagnostics = vscode.languages.getDiagnostics(testFileUri);
			const hasError = diagnostics.some(
				(d) => d.severity === vscode.DiagnosticSeverity.Error
			);

			assert.ok(!hasError, 'Errors should be gone after clearing diagnostics');

			collection.dispose();
		});
	});
});
