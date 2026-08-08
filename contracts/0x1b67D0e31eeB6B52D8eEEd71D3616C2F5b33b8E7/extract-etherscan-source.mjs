import fs from 'node:fs';
import path from 'node:path';

const outputDir = path.dirname(new URL(import.meta.url).pathname);
const response = JSON.parse(fs.readFileSync(path.join(outputDir, 'etherscan-response.json'), 'utf8'));

if (response.status !== '1' || !Array.isArray(response.result) || response.result.length !== 1) {
  throw new Error(`Unexpected Etherscan response: ${response.message ?? 'unknown error'}`);
}

const contract = response.result[0];
let sourceText = contract.SourceCode;
if (sourceText.startsWith('{{') && sourceText.endsWith('}}')) {
  sourceText = sourceText.slice(1, -1);
}

const standardInput = JSON.parse(sourceText);
for (const [relativeName, source] of Object.entries(standardInput.sources ?? {})) {
  const target = path.resolve(outputDir, relativeName);
  if (!target.startsWith(`${path.resolve(outputDir)}${path.sep}`)) {
    throw new Error(`Unsafe source path returned by Etherscan: ${relativeName}`);
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, source.content, 'utf8');
}

fs.writeFileSync(path.join(outputDir, 'standard-input.json'), `${JSON.stringify(standardInput, null, 2)}\n`);
fs.writeFileSync(path.join(outputDir, 'abi.json'), `${JSON.stringify(JSON.parse(contract.ABI), null, 2)}\n`);

const { SourceCode, ABI, ...metadata } = contract;
fs.writeFileSync(path.join(outputDir, 'metadata.json'), `${JSON.stringify(metadata, null, 2)}\n`);

console.log(`Extracted ${Object.keys(standardInput.sources ?? {}).length} source files.`);
