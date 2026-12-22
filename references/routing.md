# Default operator in T3 Code

Choose the operator once before input. This preference applies to Nassimdive only. The route command cannot switch an existing model or change T3 preferences.

| Workload | Operator and execution |
|---|---|
| `routine` or `complex` | Astra Low plans everyday Windows, Teams and website work. Use 9B for verified local navigation and form work. |
| `creative` | Astra Medium handles drawing, straightforward timeline edits, imports, layer ordering and blend modes directly. Keep an existing Astra High operator. |
| `creative-high` | Astra High handles intricate drawing, compositing, masking, animation, visual matching or ambiguous creative decisions directly. |

Classify by the work requested. Reading the Teams calendar for a motion design meeting is routine. Making the animation is creative. Use the creative route for a mixed task that includes actual design work. Keep 9B out of creative decisions.

## Choose once

Honor explicit operator requests and host delegation permissions. A selected child, active operator, sensitive task, unsupported host, or short direct action stays with its current operator. Never hand off a running session or delegate again from a child. If already on the requested Astra effort, proceed directly.

For a fresh eligible multi-step task use the T3 capabilities already obtained in this thread, or ask orchestrator_capabilities once before the first delegate. Supply only providers allowed for this task. Example using the returned capabilities object c and the known current effort if available.

```js
const available = c.providers.filter(p => p.driverKind==="codex" && p.canRunChildTask &&
  (p.canRunCrossProviderChildTask || p.providerInstanceId===c.inheritedProviderInstanceId))
  .flatMap(p => p.models.filter(m => m.id==="gpt-6.3-astra")
    .map(m => ({driverKind:p.driverKind,providerInstanceId:p.providerInstanceId,model:m.id,
      efforts:m.options?.find(o=>o.id==="reasoningEffort")?.values ?? []})))
const workload = "routine" // choose from the table above
const routing = {workload,current:c.inheritedModel,available,
  currentProviderInstanceId:c.inheritedProviderInstanceId}
const effort = c.inheritedOptions?.find(o=>o.id==="reasoningEffort")?.value
if (effort) routing.currentEffort=effort
const response = await tools.mcp__nassimdive__desktop({command:"route",routing})
text(response.content[0].text)
```

For `current` proceed directly. For `operator` use T3 delegate_task with its returned target unchanged, inherited permissions, mode wait and timeoutMs 45000. Send the user goal, constraints and instruction to use Nassimdive as sole operator, skip routing, verify and release. The parent stays off the desktop. Follow the returned next instruction. For `unavailable` or a failed delegate, report the problem. Never silently switch providers, change global settings or pass credentials. Esc, Stop, interruption or a lost session ends input for everyone.
