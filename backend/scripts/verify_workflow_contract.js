// Read-only release preflight. Accepts a staged service path for deployment.
const path = require('node:path');
const fs = require('node:fs');
const servicePath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(__dirname, '../services/webWorkflow.js');
const workflow = require(servicePath);
const controller = fs.readFileSync(process.argv[3]
  ? path.resolve(process.argv[3])
  : path.resolve(__dirname, '../controllers/webWorkflowController.js'), 'utf8');
const required = new Set(['deskStep', 'currentStep', 'nextStep', 'pathFor', 'trackFor', 'validateCompletion']);
for (const match of controller.matchAll(/workflow\.(\w+)\s*\(/g)) required.add(match[1]);
const missing = [...required].filter(name => typeof workflow[name] !== 'function');
if (missing.length) {
  console.error('Workflow release blocked: missing functions: ' + missing.join(', '));
  process.exitCode = 1;
} else {
  console.log('Workflow controller/service contract OK (' + required.size + ' functions).');
}
