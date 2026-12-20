# Kavach · Village gateway lab

What reaches a village first when the satellite link comes back? Kavach lets you put three villages through the same outage, change the order in which traffic moves and measure who waits longer.

**Training simulator only.** All villages, packets, bulletins, clocks and receipts are synthetic. This software cannot call responders, predict floods, control irrigation or transmit over a satellite.

[Experiment results](results.csv) · [Engineering notes](ENGINEERING.md) · [Community license](LICENSE)

## Compare satellite outages with Vyom

In index.html open **Satellite outage comparison** and choose **Try a 10 min outage**. For your own run, open [Vyom](https://github.com/hemu171/Vyom), download a Kavach trace, then select that JSON file here. The browser reads it locally. Changing the start minute or slot rate reruns both policies without changing the saved exercise. **Start at first outage** moves the start minute to the first sample in the trace that is not connected, so the twelve messages are queued as the link drops. Below the table, a one-hour timeline shows the link state and every transfer under each policy, coloured by message type.

The one-hour comparison starts all 12 messages at once. Three simulated villages share a single backhaul. The selected rate offers 1, 3 or 6 evenly spaced slots each minute starting at second zero. Only a connected ten-second sample at a scheduled opportunity permits one transfer. Lost slots do not roll forward. Expiry uses the drill clock with minute boundaries. The transfer list records the exact slot offset. SOS delivery means arrival at the mock server. No responder or acknowledgement is simulated here.

Run **node replay.js example-link.json 0 1** to print both transfer histories. Arguments are file, start minute (0–60, or **first** for the first outage) and slots per minute. The included trace comes from Pune with all gateways unavailable for the first ten minutes. The link file is untrusted simulation input, never evidence of real connectivity.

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
