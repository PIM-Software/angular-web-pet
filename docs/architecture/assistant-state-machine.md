# Assistant State

`AssistantStateService` holds `selectedEmotion`, the previous non-hover emotion, position, collapsed, hidden and dragging Signals, plus a readonly transient Signal. Its public `emotion` computed value reports `hidden` whenever visibility is hidden.

The typed vocabulary is `idle`, `hover`, `thinking`, `talking`, `success`, `error`, `confused`, `sleeping`, `hidden`. Sleeping can be selected manually or reached by the optional inactivity controller.

## Implemented commands

- `setEmotion(emotion)` cancels a pending temporary reset. Hidden delegates to `hide()`.
- `temporaryEmotion(emotion, durationMs = 1800)` schedules a return to idle. The demo uses it for success/error.
- `resetEmotion()` cancels that timer and restores idle.
- `show()` restores a hidden widget to idle. Calling it on an already visible widget preserves its current emotion.
- `hide()` cancels the transient timer, resets the selected emotion to idle, and sets hidden/collapsed. Temporary emotions requested while hidden are ignored.
- `toggleCollapsed()` expands/collapses controls, or shows a hidden widget.
- Hover only replaces idle or sleeping with `wakeOn: 'page'` when no transient timer is active. Leaving hover returns to idle, so a sleeping assistant stays awake. Explicit thinking/talking/confused/success/error retain priority. Hover is suppressed while hidden or dragging.
- Mascot click wakes sleeping before toggling controls; minimize itself preserves the selected emotion. Drag start wakes sleeping and suppresses hover/trailing clicks. The 120ms guard is renewed per drag and cancelled on widget destruction.
- Service destruction cancels its transient timer. Widget destruction also resets transient emotion and dragging state.
- Drag clamps/persists position; resize checks the mascot bounds.

The effect persists position, collapsed and hidden preferences. It does not persist emotion. State/storage are private and scoped to the host injector by provideAssistant, with root defaults. Public AssistantController exposes only readonly Signals/frozen positions and explicit commands; internal writable Signals are not exported.

## Optional inactivity

The widget-scoped controller resolves its host configuration, disabled by default (60000 ms when enabled). It observes visibility, emotion, transient and drag Signals. Visible idle/hover arms a single timer; leaving eligibility cancels it. Returning from a protected state starts a full interval. Repeated same-idle/show/position commands preserve an existing deadline. A readonly transient Signal also protects temporary idle/hover/sleeping when emotion equality alone would miss the temporary period. A readonly idleResetVersion counter preserves interruptions from supported commands, even if hide/show, strong/reset, transient/reset or drag/release occur in one synchronous turn before the effect can observe them. Timer callbacks also compare that version, so an old timeout cannot sleep the newly restored widget before the effect runs.

Trusted pointer, keyboard and wheel activity restarts the timer. Only the default `wakeOn: 'page'` mode wakes on outside activity. Strong emotions, transients and dragging retain priority. Scroll/focus/synthetic events are ignored by this detector. Timer callbacks recheck current eligibility and a generation guard rejects replaced callbacks. The detector changes only emotional UI state, with no session, logout, telemetry or backend effects.

See [configuration and the 5-second example](../demo.md#configure-automatic-inactivity). Existing explicit commands keep their semantics independently of activity detection.

## Evidence and boundaries

Run `npm test` for state transitions and timer cleanup. The browser checks cover [inactivity](../../e2e/assistant-inactivity.spec.ts) and [assistant-only wake](../../e2e/assistant-emotions.spec.ts).
