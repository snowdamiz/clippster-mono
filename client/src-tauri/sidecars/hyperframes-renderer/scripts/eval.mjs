#!/usr/bin/env node
// Score exported AI videos. Free and local: ffmpeg only, no browser, no server.
//
//   npm run eval -- video.mp4 [more.mp4 …] [--reference ref.mp4] [--duration 16] [--json out.json]
//   npm run eval -- --suite --outputs <folder> [--label "after prompt change"]
//
// Suite mode reads eval/cases.json, scores <outputs>/<case id>.mp4 for each case, writes
// <outputs>/scorecard.md and appends a line to <outputs>/history.jsonl so runs can be compared.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateVideo, scorecardMarkdown } from '../lib/eval.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const options = { files: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--suite') options.suite = true;
    else if (arg.startsWith('--')) options[arg.slice(2)] = argv[++i];
    else options.files.push(arg);
  }
  return options;
}

const exists = (file) => fs.access(file).then(() => true, () => false);

/** Expectations from cases.json that the generic scorecard can check. */
function expectationFindings(card, { expect = [], format } = {}) {
  const findings = [];
  if (format) {
    const [w, h] = format.split(':').map(Number);
    const actual = card.format.width / card.format.height;
    if (Math.abs(actual - w / h) > 0.02)
      findings.push({ severity: 'error', code: 'expect-format', message: `Asked for ${format}; exported ${card.format.width}×${card.format.height}.` });
  }
  if (expect.includes('music') && !card.beatSync) findings.push({ severity: 'warning', code: 'expect-music', message: 'Expected music with a clear beat; none detected.' });
  if (expect.includes('on-beat') && card.beatSync && card.beatSync.onBeat < 0.6)
    findings.push({ severity: 'warning', code: 'expect-on-beat', message: `Expected most cuts on the beat; ${Math.round(card.beatSync.onBeat * 100)}% are.` });
  if (expect.includes('audible') && (card.audio?.lufs ?? -70) < -22)
    findings.push({ severity: 'error', code: 'expect-audible', message: 'Expected audible sound.' });
  return findings;
}

async function runSuite(options) {
  const casesFile = options.cases ?? path.join(here, '..', 'eval', 'cases.json');
  const { cases, reference } = JSON.parse(await fs.readFile(casesFile, 'utf8'));
  const outputs = path.resolve(options.outputs ?? '.');
  const cards = [];
  const referencePath = options.reference ?? (reference ? path.join(outputs, reference) : null);
  if (referencePath && (await exists(referencePath))) cards.push({ ...(await evaluateVideo({ path: referencePath })), label: 'reference' });
  const missing = [];
  for (const item of cases) {
    const file = path.join(outputs, `${item.id}.mp4`);
    if (!(await exists(file))) {
      missing.push(item.id);
      continue;
    }
    process.stderr.write(`Scoring ${item.id}…\n`);
    const card = await evaluateVideo({ path: file, target: { duration: item.duration } });
    card.findings.push(...expectationFindings(card, item));
    const errors = card.findings.filter((f) => f.severity === 'error').length;
    card.score = Math.max(0, 100 - errors * 15 - (card.findings.length - errors) * 5);
    cards.push({ ...card, label: item.id });
  }

  const scored = cards.filter((card) => card.label !== 'reference');
  const average = scored.length ? Math.round(scored.reduce((sum, card) => sum + card.score, 0) / scored.length) : null;
  const historyFile = path.join(outputs, 'history.jsonl');
  const previous = (await exists(historyFile))
    ? (await fs.readFile(historyFile, 'utf8')).trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)).pop()
    : null;
  const run = {
    at: new Date().toISOString(),
    label: options.label ?? null,
    average,
    scores: Object.fromEntries(scored.map((card) => [card.label, card.score])),
  };
  await fs.appendFile(historyFile, `${JSON.stringify(run)}\n`);

  const lines = [`# AI video eval — ${run.at.slice(0, 16).replace('T', ' ')}${run.label ? ` (${run.label})` : ''}`, ''];
  lines.push(`Average score: **${average ?? '—'}** across ${scored.length} of ${cases.length} cases.`);
  if (previous) {
    const delta = average != null && previous.average != null ? average - previous.average : null;
    lines.push(`Previous run${previous.label ? ` (${previous.label})` : ''}: ${previous.average ?? '—'}${delta != null ? ` → ${delta >= 0 ? '+' : ''}${delta}` : ''}.`);
    const changed = scored.filter((card) => previous.scores?.[card.label] != null && previous.scores[card.label] !== card.score);
    for (const card of changed) lines.push(`- ${card.label}: ${previous.scores[card.label]} → ${card.score}`);
  }
  if (missing.length) lines.push('', `Not exported yet: ${missing.join(', ')}.`);
  lines.push('', scorecardMarkdown(cards, { compare: cards[0]?.label === 'reference' }));
  const markdown = `${lines.join('\n')}\n`;
  await fs.writeFile(path.join(outputs, 'scorecard.md'), markdown);
  process.stdout.write(markdown);
}

async function runFiles(options) {
  if (!options.files.length && !options.reference) {
    process.stderr.write('Usage: npm run eval -- video.mp4 [--reference ref.mp4] [--duration 16] [--json out.json]\n       npm run eval -- --suite --outputs <folder> [--label text]\n');
    process.exit(2);
  }
  const target = options.duration ? { duration: Number(options.duration) } : {};
  const cards = [];
  if (options.reference) cards.push({ ...(await evaluateVideo({ path: options.reference })), label: 'reference' });
  for (const file of options.files) cards.push(await evaluateVideo({ path: file, target }));
  if (options.json) await fs.writeFile(options.json, JSON.stringify(cards, null, 2));
  process.stdout.write(`${scorecardMarkdown(cards, { compare: Boolean(options.reference) })}\n`);
}

const options = parseArgs(process.argv.slice(2));
await (options.suite ? runSuite(options) : runFiles(options));
