// Every workload in the rendered Helm chart must carry Kubernetes' recommended labels, which cost and health
// dashboards group by. Usage: helm template aw deploy/helm/aiworld | node scripts/chart-check.mjs
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { parseAllDocuments } from 'yaml';

const WORKLOADS = new Set(['Deployment', 'StatefulSet']);
const KEYS = ['name', 'instance', 'version', 'part-of', 'managed-by'].map((key) => 'app.kubernetes.io/' + key);

const rendered = parseAllDocuments(readFileSync(0, 'utf8')).map((document) => document.toJS());
const workloads = rendered.filter((object) => WORKLOADS.has(object?.kind));
const problems = workloads.flatMap((object) => {
  const { name } = object.metadata;
  const carried = [object.metadata.labels ?? {}, object.spec.template.metadata.labels];
  return KEYS.filter((key) => !carried.every((labels) => labels[key])).map((key) => `${name} lacks ${key}`);
});
if (!workloads.length) problems.push('no workloads were rendered');
if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
}
