# Kavach · Village gateway lab

What reaches a village first when the satellite link comes back? Kavach lets you put three villages through the same outage, change the order in which traffic moves and measure who waits longer.

**Training simulator only.** All villages, packets, bulletins, clocks and receipts are synthetic. This software cannot call responders, predict floods, control irrigation or transmit over a satellite.

[Experiment results](results.csv) · [Engineering notes](ENGINEERING.md) · [Community license](LICENSE)

## Compare satellite outages with Vyom

In index.html open **Satellite outage comparison** and choose **Try a 10 min outage**. For your own run, open [Vyom](https://github.com/hemu171/Vyom), download a Kavach trace, then select that JSON file here. The browser reads it locally. Changing the start minute or slot rate reruns both policies without changing the saved exercise. **Start at first outage** moves the start minute to the first sample in the trace that is not connected, so the twelve messages are queued as the link drops. Below the table, a one-hour timeline shows the link state and every transfer under each policy, coloured by message type.

The one-hour comparison starts all 12 messages at once. Three simulated villages share a single backhaul. The selected rate offers 1, 3 or 6 evenly spaced slots each minute starting at second zero. Only a connected ten-second sample at a scheduled opportunity permits one transfer. Lost slots do not roll forward. Expiry uses the drill clock with minute boundaries. The transfer list records the exact slot offset. SOS delivery means arrival at the mock server. No responder or acknowledgement is simulated here.

Run **node replay.js example-link.json 0 1** to print both transfer histories. Arguments are file (Vyom JSON or dish CSV), start minute (0–60, or **first** for the first outage) and slots per minute. The included trace comes from Pune with all gateways unavailable for the first ten minutes. The link file is untrusted simulation input, never evidence of real connectivity.

## Contact-plan scheduling

The comparison has a third row, **Contact plan**. It borrows the idea behind contact graph routing in NASA's [ION](https://sourceforge.net/projects/ion-dtn/) delay-tolerant network stack: when future link windows are known in advance, a scheduler can plan around them instead of reacting slot by slot.

1. Moore–Hodgson selection over the known slots keeps the largest set of SOS messages and warnings that can arrive before they expire. If something has to be dropped, the message with the most remaining life goes first.
2. The selected messages are sent SOS-first whenever that still keeps every other selected message on time.
3. Farm uploads take whatever slots are left, and still pause while a delivered warning is active.

A test checks the plan against an independent maximum-matching solver on 900 random traces. In the included ten-minute outage with one slot per minute, the plan delivers all three warnings, as deadline priority does. Every SOS still arrives within 18 minutes, as with bounded priority. Neither live policy gets both. The plan is an upper bound: a real gateway only knows a predicted contact plan.

## Real Starlink dish history

The file picker also takes a CSV with a header row that includes a pop_ping_drop_rate column, one row per second. That is the per-second drop rate a dish reports and that [starlink-grpc-tools](https://github.com/sparky8512/starlink-grpc-tools) records in bulk history mode. Add the header row if your export lacks one. Each ten-second block counts as connected when its mean drop rate is below one half. Otherwise it counts as measured loss. Kavach uses up to two hours of rows, and marks anything after the recording ends as not recorded, with no slots. Everything is read in the browser and nothing is uploaded.

## CAP export

**Download CAP 1.2 · exercise** saves the selected village's latest drill bulletin as an OASIS Common Alerting Protocol 1.2 document, the ITU-T X.1303 format that India's SACHET alert system is built on. The status is always Exercise. Times count from an arbitrary drill start of 06:00 IST on 1 January 2026. The area is a synthetic village name with no coordinates.

## Run a drill in two minutes

Download the repository as a ZIP, extract it and open **index.html** in a modern browser. The simulator runs offline with no account, packages or external services.

1. Choose **10 min outage**. The clock starts just after reconnection. Each village has one soil sample, one inbound warning and between one and three outgoing practice SOS messages.
2. Choose **Run 1 min · 3 slots**. Each village sends one SOS. Try returning a mock receipt in the message history. This represents server intake only.
3. Restart the same outage, turn **Deadline priority** on and repeat the first minute. All three gateways now receive the warning first. Farm uploads pause until its original expiry.
4. Choose **35 min outage**. All six SOS messages and all three warnings have already expired. A restored link cannot undo a missed deadline.
5. Download the aggregate CSV before resetting. It excludes payloads and zone choices.

For manual tests select a village. Its link switch, sensor, SOS, warning and single-message transfer controls affect only that village. The clock, scheduling policy and shared slots span all three. Presets replace the current exercise and reset the scheduling policy.

## An experiment you can reproduce

A severe bandwidth constraint forces a choice. With a ten-minute outage and one shared transfer per minute, prioritising near-expiry warnings saves two bulletins and adds two minutes to the longest delivered SOS wait.

| Policy | Warnings delivered | SOS delivered | Longest SOS wait |
|---|---:|---:|---:|
| Bounded SOS priority | 1 / 3 | 6 / 6 | 18 min |
| Deadline priority | 3 / 3 | 6 / 6 | 20 min |

These are deterministic queue simulations. Real-world performance and safe emergency priorities require independent validation. The [42-case comparison](results.csv) varies outage duration, capacity and policy over 20 minutes after reconnection. Delays include the outage.

## Developer quick start

Use Node.js 22 for tests and Python 3 for the optional packet generator. No package installation is required.

~~~sh
node --test test.js
node benchmark.js
node replay.js example-link.json first 1
python sensor.py
~~~

Select Village 01 and paste the first output line into **Sensor input**. Choose **Ingest frame**. Repeat the packet to see duplicate rejection. Use subsequent lines in order to build the chart. The moisture threshold of 25% is illustrative.

## Data and safety

Use synthetic data in a single tab. Browser storage, where available, holds an unencrypted exercise log including zone selections. Refresh replays the log with the simulated clock paused. File URL storage varies by browser. Memory-only mode loses changes on reload. Reset clears this page's save when storage is accessible. Downloaded reports remain on disk.

## Contributing

Submit reproducible cases using synthetic data and tests. Include the scenario, expected state and observed result. Do not post real emergency reports, locations or credentials.

Kavach is source-available under the [Kavach Community License](LICENSE). Personal noncommercial experimentation, independent contributions and qualifying academic research are welcome. Company use, including internal trials and private modifications, requires prior written permission.

## Recovery checks in v0.3

The dashboard flags missed flood bulletins separately from expired SOS messages. Mock receipts become overdue five simulated minutes after arrival. Readings become stale after 60 simulated minutes. These thresholds are exercise settings, not field guidance.

A waiting SOS now follows a warning at the next eligible local transfer. New saves include a corruption checksum. Version 1 exercises retain their previous transfer order for historical events. If another tab changed the save, export any needed metrics before reloading. There is no multi-tab transaction lock or authenticated storage.

Run node --test test.js for the full exercise replay, migration, scheduling and dashboard regression checks.
