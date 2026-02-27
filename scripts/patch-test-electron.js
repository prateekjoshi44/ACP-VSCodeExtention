/**
 * Patches @vscode/test-electron to properly quote args with spaces on Windows.
 * This works around a bug where paths containing spaces (like "Personal Projects")
 * get split by cmd.exe when shell: true is used with child_process.spawn.
 */
const fs = require('fs');
const path = require('path');

const targetFile = path.join(
  __dirname, '..', 'node_modules', '@vscode', 'test-electron', 'out', 'runTest.js'
);

if (!fs.existsSync(targetFile)) {
  console.log('[@vscode/test-electron patch] runTest.js not found, skipping.');
  process.exit(0);
}

let content = fs.readFileSync(targetFile, 'utf8');

const needle = `const cmd = cp.spawn(shell ? \`"\${executable}"\` : executable, args, { env: fullEnv, shell });`;
const replacement = [
  `// Quote args containing spaces on Windows to prevent shell splitting`,
  `    const safeArgs = shell ? args.map(a => a.includes(' ') ? \`"\${a}"\` : a) : args;`,
  `    const cmd = cp.spawn(shell ? \`"\${executable}"\` : executable, safeArgs, { env: fullEnv, shell });`,
].join('\n');

if (content.includes('safeArgs')) {
  console.log('[@vscode/test-electron patch] Already patched.');
  process.exit(0);
}

if (!content.includes(needle)) {
  console.log('[@vscode/test-electron patch] Could not find target code. The package may have been updated.');
  process.exit(0);
}

content = content.replace(needle, replacement);
fs.writeFileSync(targetFile, content, 'utf8');
console.log('[@vscode/test-electron patch] Successfully patched for paths with spaces.');
