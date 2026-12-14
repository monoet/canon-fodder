# A letter before its time

Start in a fresh copy of the repository. This walkthrough writes a real thread called `ferry` in `vault/`. The offline `node lore.mjs demo` is the temporary version. The example uses a fixed date so you can paste its order IDs exactly.

## Give the room a premise

```sh
node lore.mjs init
node lore.mjs seed ferry "The ferry delivers tomorrow's letters at low tide."
node lore.mjs shift ferry --at 2026-01-05T08:00:00Z --roles meridian,briar,spindle
node lore.mjs prompt ferry 2026-01-05-dawn-meridian
```

The cartographer has a route to test. Each order contains its role, capabilities, fallback and handoff limits. The `prompt` command also reads current notes, so a second writer can use the first writer’s result.

## Leave one contribution per order

```sh
node lore.mjs reply ferry 2026-01-05-dawn-meridian "The old landing is reachable on foot only at low tide. Put the mail slot under the high-water line. A late reader has to wait."
node lore.mjs reply ferry 2026-01-05-dawn-briar "The postmaster dries each envelope on a warm plate. She will say who sent it, but never when."
node lore.mjs reply ferry 2026-01-05-dawn-spindle "Let a player deliver a warning now or wait until the river covers the slot. When they return, the sender wants the unopened letter back."
node lore.mjs status ferry
```

If you lack an anchor, use `defer` in place of `reply` and name the missing evidence. A deferred order keeps its record and cannot serve as the source of an inference. Revisit the idea in a later shift.

## Extract one statement

```sh
node lore.mjs infer ferry 2026-01-05-dawn-meridian mail-slot "At high tide the river covers the mail slot. Readers must wait until the water falls."
node lore.mjs inspect ferry mail-slot
```

The three replies stay separate. The candidate makes a smaller claim than the whole conversation. You can create other candidates by choosing new IDs.

## Check the claim

Run `inspect` between reviews when working with real material. It gives the next reviewer’s role, the supporting files and the current verdicts. The example below supplies prewritten evidence for each step.

```sh
node lore.mjs review ferry mail-slot briar pass "A courier can reach the slot at low tide. The plate explains how the postmaster handles wet envelopes."
node lore.mjs review ferry mail-slot prism pass "A wet slot makes a deadline visible without a clock."
node lore.mjs review ferry mail-slot quill pass "Grounding - The slot and landing come from the route proposal.
Tone - A familiar inconvenience leaves the time anomaly unexplained.
Continuity - No existing crossing or delivery rule conflicts.
Brevity - Two sentences give a condition and its effect.
Sources - The author supplied the tide. Meridian proposed the slot.
Structure - A location, visible state change and return condition are specified."
node lore.mjs inspect ferry mail-slot
```

Quill records all six checks on separate lines with the labels shown. The evidence can be in your language. Use a final `-` instead of a quoted text argument to supply UTF-8 on standard input.

For a negative verdict, replace `pass` with `revise` and explain the change needed. The unchanged candidate stays blocked. Edit the statement below `## Candidate` in `vault/02_INFERENCE/ferry/mail-slot.md` or submit a new candidate under a different ID. Keep the original source line and links. Review notes remain in `Reviews/` so you can trace the objection.

## Make the decision

Read the candidate and evidence. You may leave the decision open. If you accept it, replace `TICKET` with the current value printed by `inspect`.

```sh
node lore.mjs canon ferry mail-slot --approve TICKET
```

Open `vault/01_CANON/ferry/mail-slot.md`. It contains only the selected statement and its decision record. Tomorrow’s mail, the warning and the postmaster can still change independently.

A ticket binds the exact review chain, the originating order, `World.md`, the established canon, the thread’s proposals, inferences and local notes. Changing any of them can require a fresh review. Finish collecting replies before reviewing. Issuing another order by itself leaves the evidence unchanged.

This is a local workflow for trusted collaborators. Role labels and tickets help prevent mistakes. Anyone able to edit the files can also change them directly. Keep the final command with the author and give automated writers only the permissions they need.
