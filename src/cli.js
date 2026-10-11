#!/usr/bin/env node
import { performance } from 'node:perf_hooks';

function extractTag(html, regex) {
  const match = html.match(regex);
  return match ? match[1].trim() : null;
}

function extractAll(html, regex) {
  return [...html.matchAll(regex)].map((m) => m[1].trim());
}

function parseJsonLd(html) {
  const blocks = extractAll(
    html,
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  const valid = [];
  let invalidCount = 0;

  for (const raw of blocks) {
    try {
      const parsed = JSON.parse(raw);
      const types = Array.isArray(parsed)
        ? parsed.map((item) => item['@type']).filter(Boolean)
        : [parsed['@type']].filter(Boolean);
      valid.push(...types);
    } catch {
      invalidCount += 1;
    }
  }

  return { total: blocks.length, types: valid, invalidCount };
}

export async function auditPage(targetUrl) {
  const start = performance.now();
  const response = await fetch(targetUrl, {
    redirect: 'follow',
    headers: { 'User-Agent': 'seo-vitals-auditor/1.1' },
  });
  const ttfbMs = Math.round(performance.now() - start);
  const html = await response.text();

  const title = extractTag(html, /<title[^>]*>([\s\S]*?)<\/title>/i);
  const metaDesc = extractTag(
    html,
    /<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i
  );
  const canonical = extractTag(
    html,
    /<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']*)["'][^>]*>/i
  );
  const robots = extractTag(
    html,
    /<meta[^>]*name=["']robots["'][^>]*content=["']([^"']*)["'][^>]*>/i
  );
  const ogTitle = extractTag(
    html,
    /<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']*)["'][^>]*>/i
  );
  const h1List = extractAll(html, /<h1[^>]*>([\s\S]*?)<\/h1>/gi).map((t) =>
    t.replace(/<[^>]+>/g, '').trim()
  );
  const jsonLd = parseJsonLd(html);

  const issues = [];
  if (response.status !== 200) issues.push(`Non-200 HTTP status: ${response.status}`);
  if (ttfbMs > 800) issues.push(`High TTFB latency (${ttfbMs}ms > 800ms)`);
  if (!title) issues.push('Missing <title> tag');
  else if (title.length < 30 || title.length > 65)
    issues.push(`Title length (${title.length} chars) outside 30-65 char target`);
  if (!metaDesc) issues.push('Missing meta description');
  else if (metaDesc.length < 110 || metaDesc.length > 165)
    issues.push(`Meta description length (${metaDesc.length} chars) outside 110-165 char target`);
  if (!canonical) issues.push('Missing canonical <link> tag');
  if (h1List.length === 0) issues.push('Missing <h1> heading');
  if (h1List.length > 1) issues.push(`Multiple <h1> headings found (${h1List.length})`);
  if (!ogTitle) issues.push('Missing og:title Open Graph tag');
  if (jsonLd.invalidCount > 0) issues.push(`Invalid JSON-LD blocks: ${jsonLd.invalidCount}`);

  return {
    url: response.url,
    status: response.status,
    ttfbMs,
    title,
    metaDescriptionLength: metaDesc ? metaDesc.length : 0,
    canonical,
    robots: robots || 'index, follow (default)',
    h1Count: h1List.length,
    jsonLd,
    passed: issues.length === 0,
    issues,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const url = args.find((arg) => !arg.startsWith('--'));

  if (!url) {
    console.error('Usage: seo-audit <URL> [--json]');
    process.exit(1);
  }

  try {
    const report = await auditPage(url);
    if (asJson) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`\nTechnical SEO Audit: ${report.url}`);
      console.log(`Status: ${report.status} | TTFB: ${report.ttfbMs}ms | H1 count: ${report.h1Count}`);
      console.log(`Title: ${report.title || 'MISSING'}`);
      console.log(`Canonical: ${report.canonical || 'MISSING'}`);
      console.log(`JSON-LD Types: ${report.jsonLd.types.join(', ') || 'None'}`);
      if (report.issues.length === 0) {
        console.log('\nPASS: No technical SEO issues detected.');
      } else {
        console.log(`\nFound ${report.issues.length} issue(s):`);
        report.issues.forEach((issue, idx) => console.log(`  ${idx + 1}. ${issue}`));
      }
    }
    process.exit(report.passed ? 0 : 2);
  } catch (err) {
    console.error(`Audit failed: ${err.message}`);
    process.exit(1);
  }
}

main();
