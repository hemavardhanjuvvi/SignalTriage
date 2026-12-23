# Engineering notes

## Execution model

~~~text
sensor.py or browser slider -> codec.js -> village gateway
                                               |
mock bulletin queue -> shared slot scheduler <- SOS and farm queues
                                               |
                               message history and aggregate report
~~~

The simulator represents both ends of the link in one browser. No external services run. Each Gateway in gateway.js owns a message history, link flag, current warning and device sequence. Lab in lab.js coordinates three gateways, one virtual clock and a rotating network cursor. ui.js renders results using text nodes. benchmark.js runs the same model without the browser.

## Delivery semantics

| Traffic | Direction | Queue life | Outcome |
|---|---|---:|---|
| Soil | Outbound | 60 min | Newest pending sample replaces older samples |
| Drill | Inbound | 15 min | Activation on arrival until original expiry |
| Practice SOS | Outbound | 30 min | Server intake followed by optional simulated receipt |

Expiry is inclusive at the deadline and applies to pending messages. Delivered warnings remain in history after crisis mode ends. Expiry does not establish safety. There is at most one pending bulletin per village. Manual receipt actions require connectivity and consume no simulated slots.

A shared slot visits villages in round-robin order, skipping offline or ineligible queues. At each station, the default gives SOS first choice but promotes a waiting warning after two consecutive SOS transfers. The optional policy also promotes warnings with at most five minutes left. After a warning transfer, a queued SOS gets the next eligible local transfer, even under repeated urgent bulletins. This bounds turns, not wall-clock time or individual waits in a backlog. Farm traffic can starve during a prolonged crisis. An operator can bypass the rotation with a manual transfer. Neither scheduling policy is suitable for real dispatch.

Benchmark runs allocate all slots at the start of each simulated minute before advancing time. They generate no new traffic or receipts after reconnection. The browser P95 uses nearest rank over all successful transfers at a station. It excludes expired and replaced items. Benchmark SOS waits include successful SOS only. Blank delay fields mean no qualifying transfers. Compare delays with expiry counts to avoid survivor bias.

## Sensor frame v1

Six bytes encoded as twelve hex digits. One simulated sensor per station.

| Offset | Value | Meaning |
|---|---|---|
| 0 | 4B | Magic |
| 1 | 01 | Version |
| 2 | 01–03 | Station |
| 3 | 00–FF | Rolling sequence |
| 4 | 00–64 | Integer moisture percentage |
| 5 | CRC | CRC-8 polynomial 0x07, initial 0, no reflection or final XOR |

Example 4B010101167D encodes station 1, sequence 1 and moisture 22. The receiver accepts an initial sequence and subsequent forward distances 1 through 127 modulo 256. Reboot, multiple devices or longer gaps need a new session design. A CRC detects corruption and provides no sender authentication. The Python example emits synthetic packets to stdout only.

## Recovery and trust boundaries

The local save stores a version and ordered triples of station, action and argument. Restoration replays accepted operations in a fresh Lab with limits of 150,000 characters and 2,500 events. Version 2 includes a CRC-32 over the canonical event array and legacy event count to detect accidental damage. Old version 1 exercises have no checksum. They replay under the original scheduling rule for the legacy prefix and switch to the updated rule for new events. Historical outcomes survive later saves. The checksum cannot authenticate the sender or prevent intentional changes. Invalid input falls back to a blank in-memory exercise. Concurrent edits are unsupported. A changed storage value disables saving on the next write. These checks do not make logs tamper-proof. The CSV is a summary, not a backup.

## Field deployment gaps

- Separate upstream and local queues. Validate persistent message IDs and idempotency across actual device restarts, link loss and clock changes.
- Authenticate sensors and verify bulletin issuer, region, updates and cancellations. Add managed keys, revocation, secure storage and retention limits.
- Model variable packet sizes, loss, acknowledgement traffic, power failures and actual terminal capacity. Exercise failover with independent ground paths.
- Test last-mile reach with local operators. Distinguish gateway receipt, resident notification, responder acceptance and resolution. Establish staffed escalation for missed deadlines.
- Obtain hardware, radio, security and operational approvals and validate with authorised partners before any real deployment.

## Comparison replay

replay.js turns a link trace into slot opportunities, then runs the same twelve messages three ways. Bounded and Deadline replay the real Lab, so they use the same gateway code as the dashboard. Contact plan works from a forecast of the slots, which is the true sequence unless forecast.js supplies a wrong one, and plans again at every real slot. It treats each message as a unit job with a deadline at its expiry minute. Moore–Hodgson selection is optimal for the number of on-time unit jobs on a fixed slot sequence. A message is placed in a slot only if every remaining selected message still fits the later slots in deadline order. Dish history CSV rows are averaged in ten-second blocks. N blocks after the recording ends carry no slots.

## CAP 1.2 export

cap.js writes one alert per drill bulletin, with elements in the order the CAP 1.2 schema requires: identifier, sender, sent, status, msgType, scope, note and one info block. Text fields are XML-escaped. The sender uses the reserved .invalid domain.
