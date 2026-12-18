# Kavach

Kavach simulates a village gateway sharing an intermittent satellite link between agricultural sensors and emergency drills. Disconnect the link to see which messages stay local, which expire and which move first when service returns.

**Source-available under the [Kavach Community License](LICENSE).** Personal noncommercial projects, independent contributions and noncommercial academic research are welcome. Company use, including internal experiments and private modifications, requires prior written permission.

## Run locally

Open index.html in a modern browser. No installation, accounts or internet needed. Use synthetic data only. The dashboard combines the village and remote operator views for training. Messages live in memory until reset or reload. Time moves only when you advance it.

## Try an outage

1. Disconnect. Record a 22% sample. The local threshold indicator works offline. The 25% cutoff is arbitrary and carries no agronomic meaning.
2. Queue a flood drill and a practice SOS. Attempt a transfer. Neither message can cross the outage.
3. Reconnect and transfer twice. The SOS reaches the mock server first. The warning reaches the village second. Return the mock receipt. No responder has been dispatched.
4. Try transferring the farm reading during crisis mode. Advance time by 15 minutes and try again.
5. Reset and repeat with a 15-minute outage. The expired warning stays in history and cannot activate crisis mode.

Run node --test test.js with Node 22. gateway.js contains the state machine, ui.js the browser controls. The simulator centralises both ends of the link. It does not authenticate bulletins, persist queues, provide real transport, reach phones or connect to emergency services.

## Before a field pilot

Separate the village and server queues. Add encrypted durable storage, unique message IDs across restarts, retry limits, duplicate suppression and a trusted clock. Reserve capacity for inbound warnings so sustained SOS traffic cannot starve them. Replace silent expiry with staffed escalation and visible failure notifications. Validate warning issuer, area, expiry, updates and cancellation. Distinguish server receipt, responder acceptance and resolution.

Test a local public display or staffed relay during tower outages. Ordinary phones need a reachable local network or compatible direct satellite service. Validate terminal and operator permissions, power autonomy, link budget and recurring costs before committing to a satellite product. Keep emergency data separate from farm records and exclude it from commercial sharing. Conduct controlled drills with local authorities before relying on any channel.


## Contributing

Use synthetic data. Run the tests and include a reproducible scenario with each change. Submit public pull requests under the [same license](LICENSE) only if you have the right to do so. Never include credentials, real locations or personal emergency reports.
