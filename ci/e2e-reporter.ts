import { execFileSync } from 'node:child_process';
import { copyFileSync, globSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { FullResult, Reporter, Suite, TestCase } from '@playwright/test/reporter';

const liveSpec = 'mock-payment-purchase.spec.ts';
const escape = (value: string) => value.replace(/[<>&"']/g, (character) =>
  ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[character] ?? character);

export default class E2eReporter implements Reporter {
  private tests: TestCase[] = [];
  private suite: string;

  constructor({ suite }: { suite: string }) {
    this.suite = suite;
  }

  onBegin(_config: unknown, root: Suite) {
    this.tests = root.allTests();
  }

  printsToStdio() {
    return true;
  }

  async onEnd(result: FullResult): Promise<{ status: FullResult['status'] }> {
    const output = join('ci-results', this.suite);
    mkdirSync(output, { recursive: true });
    const rows = this.tests.map((test, index) => {
      const spec = relative('e2e', test.location.file);
      const title = test.title;
      const attempt = test.results.at(-1);
      const status = attempt?.status ?? 'skipped';
      const error = attempt?.errors[0];
      const line = error?.location?.file === test.location.file ? error.location.line : undefined;
      const evidence: string[] = [];
      if (status !== 'passed' && status !== 'skipped') {
        for (const { name, path } of attempt?.attachments ?? []) {
          if (!path) continue;
          if (name === 'trace') {
            const file = `failure-${index + 1}-trace.json`;
            execFileSync('python3', ['ci/filter-trace.py', path, join(output, file)]);
            evidence.push(file);
          }
          const allowedMockScreenshot = this.suite === 'mocked' &&
            !['cart.spec.ts', 'issue-39-auth.spec.ts', 'issue-38-account.spec.ts'].includes(spec) &&
            name === 'screenshot';
          if (allowedMockScreenshot || name === 'masked-checkout') {
            const file = `failure-${index + 1}.png`;
            copyFileSync(path, join(output, file));
            evidence.push(file);
          }
        }
      }
      return { spec, title, status, line, evidence, duration: (attempt?.duration ?? 0) / 1000 };
    });

    const passed = rows.filter(({ status }) => status === 'passed').length;
    const skipped = rows.filter(({ status }) => status === 'skipped').length;
    const failed = rows.length - passed - skipped;
    const expectedSpecs = globSync('**/*.spec.ts', { cwd: 'e2e' })
      .filter((spec) => (spec === liveSpec) === (this.suite === 'live'));
    const discovered = new Set(rows.map(({ spec }) => spec));
    const missing = expectedSpecs.filter((spec) => !discovered.has(spec));
    const unexpected = [...discovered].filter((spec) => !expectedSpecs.includes(spec));
    const correctSelection = rows.length > 0 && missing.length === 0 && unexpected.length === 0;
    const gate = result.status === 'passed' && correctSelection && failed === 0 && skipped === 0 ? 'passed' : 'failed';
    const summary = `${this.suite}: ran=${passed + failed} passed=${passed} failed=${failed} skipped=${skipped} gate=${gate}`;
    process.stdout.write(`${summary}\n`);
    for (const spec of [...discovered].sort()) {
      process.stdout.write(`${spec}: ${rows.filter((row) => row.spec === spec).length} discovered\n`);
    }
    for (const spec of missing) process.stdout.write(`Missing spec: ${spec}\n`);
    for (const spec of unexpected) process.stdout.write(`Unexpected spec: ${spec}\n`);
    for (const row of rows.filter(({ status }) => status !== 'passed')) {
      process.stdout.write(`${row.status} ${row.spec}${row.line ? `:${row.line}` : ''} :: ${row.title}\n`);
    }
    const cases = rows.map(({ spec, title, duration, status }) =>
      `<testcase classname="${escape(spec)}" name="${escape(title)}" time="${duration}">${status === 'passed' ? '' : status === 'skipped' ? '<skipped/>' : `<failure message="${status}"/>`}</testcase>`);
    // A runner failure (including empty discovery) must appear in JUnit even without a failing test.
    const runnerFailure = gate === 'failed' && failed === 0 ? 1 : 0;
    if (runnerFailure) cases.push('<testcase name="Required suite gate"><failure message="Runner failed or required tests did not execute"/></testcase>');
    writeFileSync(join(output, 'junit.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<testsuite name="${this.suite}" tests="${rows.length + runnerFailure}" failures="${failed + runnerFailure}" skipped="${skipped}">\n${cases.join('\n')}\n</testsuite>\n`);
    const table = rows.map(({ spec, title, status, evidence }) =>
      `<tr><td>${escape(spec)}</td><td>${escape(title)}</td><td>${status}</td><td>${evidence.map((file) => `<a href="${file}">${file}</a>`).join(' ')}</td></tr>`);
    writeFileSync(join(output, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><title>${this.suite} E2E</title><h1>${summary}</h1><table><tr><th>Spec</th><th>Test</th><th>Status</th><th>Evidence</th></tr>${table.join('\n')}</table></html>\n`);
    return { status: gate };
  }
}
