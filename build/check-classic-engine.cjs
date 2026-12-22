const { readFile } = require('node:fs/promises');
const path = require('node:path');

const requiredFunctions = [
  '_ui_set_minimap_reference_size',
  '_ui_set_minimap_bottom_inset',
  '_ui_get_minimap_rect',
  '_replay_install_verified_rules',
  '_malloc',
  '_free',
];

async function main() {
  const directory = path.resolve(process.argv[2] || 'docs/v1.4');
  const createEngine = require(path.join(directory, 'openbw.js'));
  const wasmBinary = await readFile(path.join(directory, 'openbw.wasm'));
  const engine = await createEngine({ wasmBinary, noInitialRun: true });
  const missing = requiredFunctions.filter(name => typeof engine[name] !== 'function');
  if (!(engine.HEAPU32 instanceof Uint32Array)) missing.push('HEAPU32');
  if (missing.length) {
    throw new Error(`Missing classic engine interfaces in ${directory}: ${missing.join(', ')}`);
  }
  console.log(`Classic engine interfaces verified in ${directory}`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
