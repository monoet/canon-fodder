# Weekly action matrix

The first table shows roles whose focus changes through the day. The second shows roles that keep the same assignment across shifts. See [shift mechanics](SHIFTS.md) for limits and fallback actions.

Generated from [the matrix](../routing/weekly_matrix.json) and [the roster](../routing/roles.json) with `node tools/matrix.mjs`.

## Monday through Sunday

| Role | Dawn | Midday | Dusk | Night | Domain review |
| --- | --- | --- | --- | --- | --- |
| [Baton](../agents/baton.md) | routing sync | control panel pass | routing sync | control panel pass | Support only |
| [Kestrel](../agents/kestrel.md) | daily observe | weekly synthesis prep | daily observe | weekly synthesis prep | Support only |

| Every shift | Primary focus | Second pass | Support | Domain review |
| --- | --- | --- | --- | --- |
| [Meridian](../agents/meridian.md) | world structure pass | area inference pass | check comms · pulse status | Briar |
| [Briar](../agents/briar.md) | character brief | canon weave | check comms | Meridian |
| [Spindle](../agents/spindle.md) | side quest | region arc | check comms | Meridian + Briar |
| [Reed](../agents/reed.md) | conversation topology | coverage audit | check comms · pulse status | Briar + Meridian + Spindle |
| [Tinker](../agents/tinker.md) | item brief | reward frame | check comms | Spindle |
| [Gauge](../agents/gauge.md) | Standby | — | check comms | Spindle |
| [Prism](../agents/prism.md) | execute craft research | deposit craft intel | check comms | Support only |
| [Quill](../agents/quill.md) | structure audit | registry sync | check comms | Support only |
| [Beacon](../agents/beacon.md) | externalization pass | publish queue triage | check comms | Support only |


After domain review, Prism checks the writing and Quill checks the evidence. The author makes the [canon decision](WALKTHROUGH.md#make-the-decision).
