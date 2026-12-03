import { readFile, access } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');

const ROUTES = [
  '/',
  '/features',
  '/hms-india',
  '/hms-india/hyderabad',
  '/hms-india/bengaluru',
  '/hms-india/mumbai',
  '/hms-india/delhi-ncr',
  '/hms-india/chennai',
  '/hms-india/pune',
  '/hms-india/ahmedabad',
  '/hms-india/kolkata',
  '/abdm-integration',
  '/compare',
  '/clinic-management-software-india',
  '/insights',
  '/privacy',
  '/terms',
  '/insights/eliminating-revenue-leakage-indian-hospitals-tpa-pmjay',
  '/insights/abdm-nabh-digital-readiness-checklist-india',
  '/insights/eliminating-hospital-revenue-leakage-via-realtime-reconciliation',
  '/insights/optimizing-emergency-room-throughput-with-predictive-triage',
  '/insights/reducing-clinical-prescription-errors-via-automated-cross-verification',
  '/insights/best-cloud-based-hospital-management-system-software',
  '/insights/best-medical-billing-and-coding-software-rcm',
];

const REQUIRED_DIST_FILES = [
  'robots.txt',
  'sitemap.xml',
  'llms.txt',
  'llms-full.txt',
  'ai.txt',
  'manifest.webmanifest',
  '_headers',
  '.well-known/ai-instructions.txt',
];

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  let errors = 0;
  let warnings = 0;

  for (const rel of REQUIRED_DIST_FILES) {
    const ok = await exists(path.join(distDir, rel));
    if (!ok) {
      console.error(`[seo-audit] MISSING required file in dist/: ${rel}`);
      errors++;
    }
  }

  for (const route of ROUTES) {
    const filePath =
      route === '/'
        ? path.join(distDir, 'index.html')
        : path.join(distDir, route.slice(1), 'index.html');

    if (!(await exists(filePath))) {
      console.error(`[seo-audit] MISSING prerendered HTML for ${route}`);
      errors++;
      continue;
    }

    const html = await readFile(filePath, 'utf-8');

    const titleMatch = html.match(/<title>(.*?)<\/title>/is);
    const title = titleMatch ? titleMatch[1].trim() : '';
    if (!title) {
      console.error(`[seo-audit] ${route}: missing <title>`);
      errors++;
    } else if (!/endomatics/i.test(title)) {
      console.warn(`[seo-audit] ${route}: <title> does not contain ENDOMATICS`);
      warnings++;
    }

    const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
    if (!descMatch || !descMatch[1].trim()) {
      console.error(`[seo-audit] ${route}: missing meta description`);
      errors++;
    }

    const expectedUrl = `https://endomatics.com${route === '/' ? '/' : route}`;
    if (!html.includes(`<link rel="canonical" href="${expectedUrl}"`)) {
      console.error(`[seo-audit] ${route}: missing or mismatched canonical (${expectedUrl})`);
      errors++;
    }

    if (!html.includes(`hreflang="en-IN" href="${expectedUrl}"`)) {
      console.error(`[seo-audit] ${route}: missing hreflang="en-IN"`);
      errors++;
    }

    const h1Count = (html.match(/<h1[\s>]/gi) || []).length;
    if (h1Count !== 1) {
      console.warn(`[seo-audit] ${route}: expected 1 <h1>, found ${h1Count}`);
      warnings++;
    }

    const gtmCount = (html.match(/googletagmanager\.com\/gtm\.js\?id=GTM-PFDX2V2X/g) || []).length;
    if (gtmCount !== 1) {
      console.error(`[seo-audit] ${route}: expected 1 GTM-PFDX2V2X tag, found ${gtmCount}`);
      errors++;
    }

    const jsonLdMatches = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
    if (jsonLdMatches.length === 0) {
      console.warn(`[seo-audit] ${route}: no JSON-LD structured data found`);
      warnings++;
    } else {
      for (const m of jsonLdMatches) {
        try {
          JSON.parse(m[1]);
        } catch (err) {
          console.error(`[seo-audit] ${route}: invalid JSON-LD: ${err.message}`);
          errors++;
        }
      }
    }
  }

  console.log(
    `[seo-audit] Checked ${ROUTES.length} routes & ${REQUIRED_DIST_FILES.length} discovery files: ${errors} errors, ${warnings} warnings.`,
  );
  if (errors > 0) process.exit(1);
}

main();
