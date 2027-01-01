// Offline review tool. No wallet access, transaction construction or network calls.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { RAW } from '../site/market.mjs';

const amount = value => {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,17}$/.test(value) || BigInt(value)>100000000000000000n)
    throw Error('Use a positive integer string in BLUEX base units');
  return BigInt(value);
};
function wallet(value) {
  if (typeof value !== 'string' || !/^0:[0-9a-f]{64}$/i.test(value)) throw Error('Expected raw basechain address');
  const normalized = value.toLowerCase();
  if (normalized === RAW || normalized === '0:'+'0'.repeat(64)) throw Error('Invalid party address');
  return normalized;
}

export function plan({customer, budget, jobs}) {
  const payer = wallet(customer);
  const cap = amount(budget);
  if (!Array.isArray(jobs) || !jobs.length) throw Error('No completed orders');
  const seen = new Set(), recipients = new Map();
  let total = 0n;
  for (const job of jobs) {
    if (typeof job.id !== 'string' || !/^[a-z0-9_-]{1,96}$/.test(job.id) || seen.has(job.id))
      throw Error('Invalid or duplicate job ID');
    seen.add(job.id);
    if (job.accepted !== true || job.consented !== true || job.paid !== false) throw Error('Job is ineligible');
    const recipient = wallet(job.provider);
    if (payer === recipient) throw Error('Self-payment');
    const units = amount(job.amount);
    total += units;
    if (total > cap) throw Error('Customer budget exceeded');
    recipients.set(recipient, (recipients.get(recipient) ?? 0n) + units);
  }
  return {
    mode:'preview-only', master:RAW, customer:payer, networkFeePayer:payer,
    totalBaseUnits:String(total), remainingBaseUnits:String(cap-total),
    recipients:[...recipients].map(([recipient,n])=>({recipient,baseUnits:String(n)}))
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const input = JSON.parse(readFileSync(0,'utf8'));
  console.log(JSON.stringify(plan(input), null, 2));
}
