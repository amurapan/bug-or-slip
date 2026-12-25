import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { countDeviations, generateAllRules, ruleId, solveRule } from '../src/core/rules';
import type { BehaviorEntry, Rule } from '../src/core/types';

function main() {
  const t0 = Date.now();
  const allRules = generateAllRules();

  // Pass 1: fast sample to pre-bucket
  const samplePairs: Array<[number, number]> = [];
  for (let a = 10; a < 1000; a++) {
    for (let b = 1; b <= a; b++) {
      if ((a * 31 + b * 17) % 97 === 0) {
        samplePairs.push([a, b]);
      }
    }
  }

  let groups: Rule[][] = [];
  const sampleMap = new Map<string, Rule[]>();
  for (const r of allRules) {
    const key = samplePairs.map(([a, b]) => solveRule(r, a, b)).join(',');
    const arr = sampleMap.get(key);
    if (arr) arr.push(r);
    else sampleMap.set(key, [r]);
  }
  groups = [...sampleMap.values()];

  // Pass 2: exact refinement over ALL pairs 10 <= a <= 999, 1 <= b <= a
  const finalGroups: Rule[][] = [];
  const multiGroups: Rule[][] = [];
  for (const g of groups) {
    if (g.length === 1) finalGroups.push(g);
    else multiGroups.push(g);
  }

  if (multiGroups.length > 0) {
    // Split each multiGroup by checking all pairs (a, b)
    let activeGroups = multiGroups;
    for (let a = 10; a <= 999 && activeGroups.length > 0; a++) {
      for (let b = 1; b <= a && activeGroups.length > 0; b++) {
        const nextActive: Rule[][] = [];
        for (const g of activeGroups) {
          const firstVal = solveRule(g[0], a, b);
          let allSame = true;
          for (let i = 1; i < g.length; i++) {
            if (solveRule(g[i], a, b) !== firstVal) {
              allSame = false;
              break;
            }
          }
          if (allSame) {
            nextActive.push(g);
          } else {
            const subMap = new Map<number, Rule[]>();
            for (const r of g) {
              const v = solveRule(r, a, b);
              const arr = subMap.get(v);
              if (arr) arr.push(r);
              else subMap.set(v, [r]);
            }
            for (const sub of subMap.values()) {
              if (sub.length === 1) finalGroups.push(sub);
              else nextActive.push(sub);
            }
          }
        }
        activeGroups = nextActive;
      }
    }
    for (const g of activeGroups) {
      finalGroups.push(g);
    }
  }

  // Pick representative with fewest deviations (tie-break by ruleId)
  const behaviors: BehaviorEntry[] = finalGroups.map((g) => {
    const sorted = [...g].sort((r1, r2) => {
      const d = countDeviations(r1) - countDeviations(r2);
      if (d !== 0) return d;
      return ruleId(r1).localeCompare(ruleId(r2));
    });
    const rep = sorted[0];
    return {
      id: ruleId(rep),
      rule: rep,
      deviations: countDeviations(rep),
      equivalentCount: g.length,
    };
  });

  behaviors.sort((a, b) => {
    if (a.deviations !== b.deviations) return a.deviations - b.deviations;
    return a.id.localeCompare(b.id);
  });

  const outPath = resolve(process.cwd(), 'src/data/behaviors.json');
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(
    outPath,
    JSON.stringify(
      {
        totalRules: allRules.length,
        distinctBehaviors: behaviors.length,
        domain: '10 <= a <= 999, 1 <= b <= a',
        pairCount: 499455,
        behaviors,
      },
      null,
      2
    ) + '\n'
  );

  const byDev = [0, 1, 2, 3, 4, 5].map(
    (d) => behaviors.filter((b) => b.deviations === d).length
  );
  console.log(
    `Built ${behaviors.length} distinct behaviors from ${allRules.length} rules (by dev: ${byDev.join('/')}) in ${Date.now() - t0}ms`
  );
}

main();
