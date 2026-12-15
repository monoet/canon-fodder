# Working on Canon Fodder

Start with Node.js 24 or later. Keep the toolkit portable and keep sample material original. Use a disposable folder for walkthroughs. Avoid including personal notes, model credentials, traces or real work orders in a change.

| To change | Start here |
| --- | --- |
| Mission and writing examples | [Role profiles](agents) |
| Domain ownership and peer order | [Roster](routing/roles.json) |
| Timing, density and handoff limits | [Window contract](routing/window_contract.json) |
| Recurring assignments | [Weekly matrix](routing/weekly_matrix.json) |
| Actions and skills | [Action registry](routing/action_registry.json) and [skill sets](routing/loadout_registry.json) |
| Order resolution | [Schedule adapter](runtime/schedule.mjs), [clock](runtime/clock.ts), [resolver](runtime/window_resolver.ts) and [dispatcher](dispatch/dispatcher.ts) |
| Notes and context | [Vault](runtime/vault.mjs) |
| Review and author decisions | [Review service](runtime/review.mjs) |

A role with an empty peer list contributes support notes. A domain role requires at least one peer and a focus assignment to author proposals. Prism and Quill follow those peers automatically. Avoid self-review. Keep creative evidence in Markdown so authors can inspect changes without a service.

For an action, add a registry key in the form `action.role.task`. Assign it a `cron` task or `pulse` communication type and an existing or new skill set. Add the short task name to a plan owned by the same role, or request it on demand. Describe the expected artifact and boundary in the role profile.

Before sharing a change, run these commands from a fresh checkout.

```sh
node lore.mjs check
node --test
node lore.mjs demo
```

After a schedule or roster edit, regenerate the [readable matrix](DOCS/MATRIX.md) with `node tools/matrix.mjs`.

Add a test for the behavior you changed. For a schedule change, check both sides of the window boundary. For a workflow change, check a rejected path as well as a successful one. Include a small reproduction and the expected outcome with the change. Keep private material out of examples and issue reports.
