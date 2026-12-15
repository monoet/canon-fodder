# Running the room

## Read the matrix

```sh
node lore.mjs matrix --window dawn --roles baton,meridian,briar
node lore.mjs matrix --window midday --roles gauge --action experience_sim
node lore.mjs matrix --dense --window dawn_1 --roles spindle
```

The [weekly matrix](../routing/weekly_matrix.json) selects a plan by role, weekday and window. Each slot references an [action](../routing/action_registry.json) and its [skills](../routing/loadout_registry.json). The role’s [profile](../agents) describes what a good answer looks like. `matrix` is read-only.

| Window | Default hours in UTC | A use for this shift |
| --- | --- | --- |
| Dawn | 06:00–11:00 | Route a new idea and propose a place or character. |
| Midday | 11:00–16:00 | Test an implication with a second role. |
| Dusk | 16:00–21:00 | Check the handoff and develop a consequence. |
| Night | 21:00–02:00 | Record open decisions and blockers. |
| Rest | 02:00–06:00 | Clock-driven calls issue no work. |

`--zone Europe/Lisbon` uses another time zone. `--at 2026-01-05T10:00:00Z` replays a particular instant. The night belongs to its opening day even after midnight. `--window dawn` explicitly selects a logical window on the supplied or current date. `--dense` splits each window into four 75-minute blocks. The first restricts its primary focus to pulses and the last favors short notes. Use one density and zone consistently for a thread.

`focus_a` and `focus_b` hold the primary task and a second pass. Support slots carry handoffs and status. `review_a` is available for extra reviews. Empty slots stay idle. A missing primary assignment can select a configured fallback. For a creative blocker the order tells the writer which alternative to try. Writers honor the local communication budget and any requirement to finish focus work before leaving a status note. One reply closes the order as a whole.

Gauge normally waits for questions. Use `--roles gauge --action system_audit` with `shift` to give Gauge a focused task. Kestrel observes silently. Baton recommends who should work next. Use `--roles` to request that sequence.

## Schedule a shift

Initialize a vault and seed a thread once. With no program attached, each invocation writes pending orders only.

```sh
node lore.mjs shift bells --roles baton,meridian,briar,spindle
```

Run the command from the repository root with your own scheduler. For example, on a machine using UTC, this cron entry starts a round five minutes into each window. Supply your repository path and Node executable. The example assumes the `bells` thread already exists.

```cron
5 6,11,16,21 * * * cd /path/to/canon-fodder && /usr/bin/node lore.mjs shift bells --roles baton,meridian,briar,spindle
```

In Windows Task Scheduler, set the program to your Node executable, set the arguments to `lore.mjs shift bells --roles baton,meridian,briar,spindle`, and set **Start in** to the repository folder. Set local triggers to match the selected zone. Avoid overlapping runs.

The thread, opening date, window and role identify an order. Repeating the same command in the same window reuses pending work and skips closed orders. A different assignment for an existing ID is refused. Use `status` to find older pending work and `prompt`, `reply` or `defer` to finish it. To rerun a missed window use `--at` with the original time. Scheduling is optional. This repository installs no tasks or services.

## Connect a writer

A file-capable assistant can follow [AGENTS.md](../AGENTS.md). A command-line writer can instead read UTF-8 from stdin and return Markdown on stdout.

### Use a local model

The [included adapter](../examples/local-writer.mjs) expects an already running loopback server that accepts non-streaming chat completions at `/v1/chat/completions` without authentication. Replace `your-model` and `1234` with the model ID and port from your server. Run this instead of the assignment-only command, or rerun an identical pending shift with the writer attached.

```sh
node lore.mjs shift bells --window dawn --roles baton,meridian,briar -- node examples/local-writer.mjs your-model 1234
```

The adapter sends a system message and the order to `127.0.0.1` and reads the first message’s content. It refuses redirects. Verify that your server uses local inference if the material should stay on the device.

### Use another program

```sh
node lore.mjs shift bells --window dawn --roles baton,meridian,briar -- node my-writer.mjs
```

Here `my-writer.mjs` stands for a program you supply. Everything after `--` is its executable and arguments. Use an executable directly. The runner starts no shell. It executes one role at a time in the given order and rebuilds the context between replies. Use `--roles` for small batches. Omitting it selects the entire roster.

- Return one substantive contribution. Start with `DEFER` and a reason for blocked or repetitive work.
- Print only the reply to stdout. A nonzero exit, empty response, timeout (180 seconds) or oversized output (1 MiB) leaves the order pending and stops the batch. Prior replies are preserved.
- The program receives the assignment, world brief, canon and current thread material. This can grow large. Review the prompt and provider limits before running many shifts.
- The program inherits the local account’s access and environment. Use a trusted writer and keep secrets outside the vault. Only enable remote processing if you intend to send that material to the provider.
- Automation stops at replies. The author and reviewers use the [decision workflow](WALKTHROUGH.md) separately. The toolkit checks the sequence and evidence format. Humans judge the content.

## Change one day

In `routing/weekly_matrix.json` a role has an `everyday` object. To override one slot of the week, add a sibling key such as `"friday": {"dusk": "baton-control-panel-pass"}` to Baton. The other windows inherit their usual values. Use a plan owned by that role. Run `node lore.mjs check`, then preview the result with `node lore.mjs matrix --roles baton --at 2026-01-09T17:00:00Z`.
