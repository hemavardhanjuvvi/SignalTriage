// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Required Notice: Copyright 2026 Hemavardhan Juvvi (https://github.com/hemavardhanjuvvi)
// Writes the bundles of a drill exercise to stdout for tools/verify_bundles.py.
const Lab=require('../lab'),{bundles}=require('../bundle');
const lab=Lab.scenario(10);
for(let i=0;i<20;i++){lab.run(1,'slot');lab.run(1,'tick',1)}
process.stdout.write(Buffer.concat(lab.nodes.map((g,i)=>Buffer.from(bundles(g.messages,i+1)))));
