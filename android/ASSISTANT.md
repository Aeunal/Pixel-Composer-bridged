# Project assistant

Tap **Chat** in the center of the bottom bar. Tap the project title to browse Assets. The pencil opens Canvas and the editor tabs. From there, **Settings → Export** saves an editable project, PNG, sprite sheet or GIF.

Pinch the preview to zoom, drag to pan and tap the percentage to fit. Double-tap to zoom in or fit. The play button starts or pauses playback without changing the view. Drag the slider to scrub. The repeat icon glows mint when looping is on. Switch it off to stop at the last frame and omit the loop instruction from GIF exports.

## Sessions and preferences

- The history icon opens the session list. Select a conversation, start a new one, check usage, delete a session or open the offline **Guide**. Deleting a session keeps your edits.
- The sliders icon opens **Chat settings**. **Allow edits**, **Preview**, **Share draft frames** and the reference project are stored per project. They apply across conversations and app restarts until you change them. When sharing is active, a small indicator appears on the sliders and a line above the message field lists what can be shared.
- New projects start read-only with no shared images or reference. Duplicates, recovered copies and exported projects leave these permissions and conversations behind. Removing a project removes its local preferences and conversations. Opening a built-in sample starts a fresh copy.
- With a configured endpoint the assistant opens on launch. Clear **Chat settings → Open chat on launch** to start on Canvas.

## Continue a request

Send clears the message field and moves the prompt into the conversation immediately. The app saves the request locally before calling the model. After an error, **Solve** immediately sends the original request with the failure and any available tool diagnostic. The model is asked to inspect the live project, check receipts and correct the cause. Current permissions and plan approval still apply. Reattach references first if the failed request had attachments. A retry can use model credits. Fix invalid connection settings before retrying an authentication failure. You can also type “Try again” or “What is left?” in the same session. Open the history icon to return to an earlier session.

A new chat starts with an empty conversation. Old requests that failed before 0.26.1 and were never saved cannot be recovered. If the original request is missing from the chat, state it once. If the app closed during a turn, check the live project before resuming.

## Plan a project

Enable **Allow edits** in Chat settings. **Plan before edits** is on by default. During planning the model can inspect the project and propose up to twelve steps. It has no write tools until you tap **Start**. You can open or collapse the plan, edit the list directly with one task per line, reorder it, or set it aside. **Save plan** updates the checklist and leaves it waiting for approval. Turn off planning in settings for direct editing.

An empty circle means pending. The animated ring marks the current step. A yellow exclamation mark asks for input, a red cross means the step stopped with an error, a pause mark means paused, and a green check means complete. The assistant must finish the current step successfully before the app starts the next one. The app checks the resulting changes and save status. An analysis or redundant step can finish without changes. The plan shows the explanation and there is no new undo transaction. An unresolved write or a changed draft blocks this route. A check cannot guarantee artistic quality.

While work runs, use **Follow AI** to see inspected frames, edited node outputs and a brief flash when the assistant captures a preview. **Free view** keeps the overall output in the player. Playing or scrubbing also switches to free view. Loop and speed changes during work affect only playback. Stop to make manual edits in the editor. Return to chat and tap **Continue** after an interruption or **Solve** on failure. Stopping discards uncommitted work in the interrupted turn.

### Return to a decision

- Open a step and tap **Restore** to return to its starting graph.
- Expand **saved actions** under a response to restore the graph before one change. Operations that only validate together share a checkpoint.
- Choose **Revisit decision** to reopen a past choice, including an automatic answer. The app asks before replacing the current graph and removing the later conversation from that branch. Choose a new answer to run forward again. The editor can undo the graph restore. This does not restore the discarded conversation.

Checkpoints are kept in local chat data and may include project images. They are not included in exported projects or sent to the model. Deleting a session removes its checkpoints. Large projects and long sessions need more device storage.

### Questions and background work

The model can offer two or three alternatives, including one recommendation. Select one or write your own. Tap **Use & continue** or **Send answer**. A palette question also lets you tap **Customize palette** to change the chosen colors. Selecting a swatch initializes its RGB sliders and hex field. **Add color**, **Remove** and **Reverse** edit the stops. A palette contains 2–12 equally spaced RGB colors and replaces the two endpoint colors in the mobile render. Use the inspector to return to the original endpoint colors and their animation. The editable mobile file, rendered frames and GIFs support palettes. The desktop format has no corresponding override. Patterns producing only two values, such as Grid and Dotted at their defaults, use the endpoint colors.

**Auto-proceed while away** is off by default. It requires Android notification access. Only an active decision with a recommendation is eligible. The app must be away for over a minute with a posted decision notification that has not been opened. Returning, touching a control, blocked notifications and missing recommendations prevent automatic selection. Plan approval and restore confirmations stay manual. An automatic answer is recorded in the conversation and can be revisited.

An Android foreground service keeps an active user-requested assistant transfer visible. Network loss, memory pressure, process termination and Android timeouts can interrupt work. Reopen the project and inspect the last saved step before resuming. Responses still require an OpenAI-compatible endpoint with tool calling.

## Tune a decision in chat

Enable **Allow edits**. Start a new conversation and tap **Tune** to prefill a request for the selected node, or ask in an existing chat. For example, “Let me choose the continent size with a live slider. Then ask me about the ocean color.” A model that supports tool calls can also offer controls when a visual choice matters.

The assistant pauses while the card is open. Drag a slider or enter an exact number, change a color, choose an option or switch an effect on and off. Play, scrub, zoom and pan the preview. The controls update the draft on the device. Moving a slider does not make an AI request or add an undo step. Check the expandable list if the assistant prepared changes before offering controls.

- **Reset** returns the fields to the values first shown on the card, including any staged setup.
- **Discard** drops the entire step, including setup. Leaving chat discards slider movements. Reopen the original card with **Revisit decision**.
- **Commit** saves the full step and stops. Use **Undo edit** to reverse it as a unit.
- **Commit & continue** saves the same step and sends a follow-up with your choices in chat history. The assistant can finish, perform the next requested edit or offer a new card. Normal sharing settings apply. Previous attachments are not resent. If the connection fails, the confirmed step stays saved.

Up to six controls can refer to different nodes. A control marked **F** edits one existing key at the indicated zero-based frame. Its interpolation and the other keys are preserved. For an expression or mapped value, change the source instead. A disabled effect needs to be switched on for its own controls to affect the output. Very large scenes can take longer to preview.

## Explore a technique

Open the history icon and choose **Guide**. Search for a subject or effect such as “planet”, “water”, “lava” or “static TV”. A technique suggests useful nodes. Tap a node to read its controls, related nodes and sample projects. **Add node** also accepts effect keywords. The counts come from the 115 bundled projects. They describe connections in the mobile conversions, which can be incomplete. No user data is collected for this index.

The guide uses the selected node of that type if available, then the first matching node in the graph. Its heading shows the ID. Without a matching node it describes a new assistant-created node. Open a numeric field on the exact layer for its own hint and **Compare values**. This renders up to three temporary versions of the layer at one frame. An animated field requires checking the keyframes or expression instead.

### Example · large landmasses

1. Check Perlin **Scale** on the actual layer. A node created with the assistant uses pixel spacing. Try 4, 24 and 40. Larger spacing produces broader features. A desktop-style node added through the editor counts lattice cells and has the opposite direction. For an imported lattice, the regular inspector can instead adjust relative spacing.
2. Hold the seed and palette fixed. Compare the land shapes first. Octaves add fine detail.
3. For two precise colors, send greyscale noise through Threshold and set the dark and light colors there. Posterize rounds each channel independently and may introduce unwanted colors.
4. Connect the result to Sphere. Its angle already rotates the texture. Check several frames before adding clouds or changing the lighting.

## Follow and review a step

Expand **Activity** to see the app’s checks, search results, staged values, warnings and save outcome. These entries record observable app events. They do not contain private model reasoning. The current session retains the text of up to 48 activity entries per response. When a change contradicts a clear size request for a noise pattern, the app can flag the direction. This uses a limited set of English and Turkish phrases. Warnings never change the value for you. A historical change is evidence of a past transaction and may have been undone. Compare it with the live graph.

Open **Compare frames** for the latest edit while the chat is open. Switch frames to compare the original and updated output at the same time. The changed-pixel count measures visible differences in the previews. It cannot measure whether the result matches your artistic intent. These local comparisons run on demand, at up to 256 pixels per side, and may differ from a full render. They work without sharing. Closing chat, switching sessions or replacing the comparison releases the in-memory views.

During a long turn the client condenses older tool exchanges every five rounds or when the tool transcript grows large. It keeps the request, recent context, a summary of work, live permissions, staged changes and the latest complete tool exchange. This does not delete stored messages. Repeated calls or a low remaining call budget trigger a request for a concise final answer. In an approved plan only the step completion tool remains available at that point. If the model still returns tools or an incomplete answer and there is a valid unresolved draft, inspect the changes, then use **Apply step** or **Discard** before continuing. This review is temporary. Leaving the session drops the uncommitted draft. Applying checks edit permission and verifies the original graph. An unresolved write error cannot enter review. A completed, valid step still follows the existing automatic commit behavior when edits are enabled.

## Check an animation

Try asking “Check the whole loop and compare the last frame to the first on the sphere layer.” Frame numbers start at zero. An animation with 24 frames ends at 23. The tools read the current draft, including staged changes. Switching on image sharing is optional.

- `compare_frames` accepts `frame_a` and `frame_b` and defaults to the first and last frames. Set `node_id` for one layer. To compare layers, give `node_a`, `node_b` and a shared `frame`, or specify a separate frame for each. The app returns changed pixels, percent, bounding box as x/y/width/height, mean absolute difference and peak channel difference. RGB is weighted by alpha so fully transparent colors do not count. The mean includes alpha and uses a 0–255 scale.
- `check_loop` measures the last-to-first transition and every internal transition at full project resolution. Ask for the median internal change, the largest internal change and the wrap divided by the median. This ratio is unavailable if the median is zero. A large value suggests a jump. Matching endpoints during motion can produce a one-frame hold. These measurements cannot tell if an object changes direction or judge artistic intent. Scrub the boundary to confirm.
- A full scan may take time on large projects. **Stop** cancels the current turn. The check leaves project timing, keys and loop playback settings intact.

## Connect on Android

1. Open **Chat → Set up connection → Connect a model**.
2. Enter a trusted HTTPS API base such as `https://your-host.example/v1`. A full URL ending in `/chat/completions` also works. Redirects are disabled.
3. Enter your server's exact model identifier for a tool-capable deployment and your key in the native Android form. Use a restricted key and a spending limit on the server. Save to store the encrypted connection on this device. Saving does not test connectivity.
4. Send **Explain my graph** to check text and tool support. Turn on **Preview** in Chat settings to include the current output. Turn on **Allow edits** for a request such as “Insert an invert effect at 30% mix between the sun and the first blend. Keep the current output.”

## Attach a reference

Tap the paperclip next to the message field. Choose an image, take a photo with a camera app or pick a UTF-8 text file. Review the thumbnails or file names and tap × to remove a selection. Send a prompt such as “Use this photo’s sky colors and silhouette layers. Keep the current canvas size and animate only the clouds.”

- Up to three attachments per message. Images must be decodable on this device, at most 24 MB and 64 megapixels. The app sends a still image resized to at most 896 pixels on the longest side. Re-encoding strips camera metadata and composites transparency against a dark background.
- Text, Markdown, CSV, JSON and log files must fit within 48 KB and 16,000 characters each. The entire selected text goes to the configured server. Check files for sensitive content before sending.
- These references do not add layers to the project. Image understanding requires a vision-enabled model. The native HTTPS bridge also limits each complete request to 2.5 million characters. If a large request fails, try fewer images or disable automatic preview sharing.

## What gets sent

- Each request goes through the Android HTTPS bridge to the configured server. The URL, model and authorization header come from native settings. JavaScript receives the model name, host, readiness and model response. The API key stays in the native client.
- Requests include the current prompt, selection ID, current frame, tools and node index. Direct sessions retain up to 120 local messages, keeping the opening exchange when older turns expire. Planned sessions also retain the turns supporting their checkpoints. Sending includes the opening request and reply, roughly 12 recent messages aligned to a user request, and up to 10 earlier request excerpts of 300 characters each. Messages and receipts are each capped at 4,000 characters for the model.
- The model can page through other retained messages in the current conversation, including failed turns. Chat text can include descriptions of previously shared references. Start a new session for an empty history.
- The model may request graph data from the open project. Choose a saved project under **Chat settings** to allow one additional graph until you clear it. References are read-only. The tools omit raw image assets, desktop payloads, other sessions, file paths and credentials.
- **Preview** shares the current output as a PNG, at most 512 pixels on its longest side. The image itself is not retained in the local chat log. Check your server's data retention before sharing artwork. No images are sent just by opening the assistant.
- Numeric comparison tools send measurements of the requested output, node and frame numbers to the model even when both image switches are off. The rendered pixels stay local in those checks.
- **Share draft frames** lets the model request any valid timeline frames, including node outputs. Sequences over three frames use a grid in request order with duplicates removed. Frames render at up to 256 pixels on the longest side and may shrink further to fit. New generated previews replace older ones in the outgoing context. Reduced previews can differ from exports. The provider may have its own context and image limits.
- Attachment contents are included only in the current turn. Tool calls may send them again within that turn. Local chat history keeps filenames, prompts and replies, which may describe their contents. Manually attached images are sent even if automatic **Preview** sharing is off.
- Tap Stop before leaving Chat during work. A server may still bill a cancelled request.
- The session list shows provider-reported usage across model calls in the selected session. Input and output use `prompt_tokens` and `completion_tokens`. The total uses `total_tokens` when present, otherwise the sum of both reported counts. Responses with no usable total are marked unreported. This is not a billing ledger.

## Skills and tools

The protocol is non-streaming OpenAI-compatible Chat Completions with function tools. The provider must support tool messages, a compatible chat template and image data URLs for vision. The client requests up to 6,144 completion tokens per call and allows up to 16 model calls per turn including retries. A live server may require additional configuration for tool parsing or thinking modes.

| Tool | Available data and actions |
| --- | --- |
| `read_history` | Page through the active conversation when history exists. Offset 0 starts at the oldest retained message. Limit 1–6 messages. |
| `session_status` | Check edit and image permissions, timeline, selection, pending work and the latest undoable transaction. |
| `guide` | Use `node_id` for the exact renderer or `topic` for a descriptor or workflow. Includes defaults, ranges, units, hints, related nodes and mapped examples where available. |
| `propose_plan` | Propose a reviewable list of steps, without project writes. |
| `finish_step` | Report success or failure of the current approved step. For reasoning or an unnecessary step send `success: true`, `no_op: true` and a short explanation in `summary`. |
| `ask_choice` | Ask a question with 2–3 options and a zero-based recommended index. |
| `ask_palette` | Offer editable palettes using the live gradient or Low/High node ID. |
| `request_controls` | Pause an editable turn with an optional question and one to six control references. Each reference uses `node_id`, `key` and optionally `frame` for an existing key. The special key `enabled` switches an effect with inputs. The app derives all widgets and limits locally. Send this call last. |
| `search_nodes` | Rank node types and techniques by subject, effect or parameter. Search is local and keyword based. |
| `compare_preview` | With draft sharing enabled, compare the original and draft at a frame, request a list of frames on the output or a node, or try two or three temporary numeric values on one node. |
| `browse_examples` | Search the built-in examples by title, section or desktop node type with `query`. The first 24 matches include one-based example IDs. Pass `example_id` to read one mapped graph and optional `node_id` for its animation. Examples are read-only. |
| `read_project` | Supply `project` as `current` or `reference`. Read title, dimensions, output, timing and nodes. Each node includes static values, keyframes, interpolation and expressions. Optional `node_id` adds parameter schemas. Use `offset` and `limit` for pages of nodes or keys. |
| `sample_frame` | Evaluate a zero-based frame, optionally for one node. This reports parameter values after keys and expressions, without rendering pixels. |
| `compare_frames` | Compare any two frames or layers numerically. |
| `check_loop` | Compare wrap with the rest of the animation for the output or one node. |
| `render_frame` | Inspect the draft output or one node visually when the user has enabled draft sharing. |
| `validate_edit` | Run a batch on a disposable copy. Inspect predicted differences, IDs and errors even in read-only mode. |
| `undo_edit` | Request reversal by transaction ID as the sole edit. Only the most recent assistant edit at the top of the live undo stack qualifies. |
| `edit_project` | Available only with explicit edit permission. Apply an ordered batch of up to 64 operations to the current draft. |

Visible layer numbers are one-based and change when wires change. Use the stable numeric node ID returned by the reader for edits. Input ports and animation frames start at zero. Colors are six-digit hex strings. Numeric parameters use the integer ranges in the registry.

For example, this one-shot edit of Dusk ridge keys the sun and the sky. The app allocates an ID for the glow. The local name `halo` is valid inside this batch. The model can use the returned ID afterward.

```json
{
  "operations": [
    {"op":"timing","frames":24,"fps":12,"loop":false},
    {"op":"key","id":3,"key":"y","frame":0,"value":55,"interpolation":"smooth"},
    {"op":"key","id":3,"key":"y","frame":23,"value":20},
    {"op":"key","id":1,"key":"top","frame":0,"value":"#0d0a26"},
    {"op":"key","id":1,"key":"top","frame":23,"value":"#403384"},
    {"op":"key","id":1,"key":"bottom","frame":0,"value":"#2b1a3d"},
    {"op":"key","id":1,"key":"bottom","frame":23,"value":"#ff9562"},
    {"op":"add","type":"glow","ref":"halo","inputs":[3],"params":{"radius":7,"strength":55}},
    {"op":"connect","id":4,"port":1,"source":"halo"}
  ]
}
```

The Timeline counter begins at 1. Tool frames and receipt entries begin at 0. Integer and RGB color keys support linear, hold, ease-in, ease-out and smooth interpolation from each key to the next. Colors interpolate per channel. Choices stay static. Keys take precedence over static values and numeric expressions run last. Use `remove_key` before switching back to a static setting. Older apps may reject projects with color keys or ignore easing and the loop setting.

Use `map` with a target `id`, a `key` from the node descriptor’s maps and a `source` ID to connect an optional surface. Use `unmap` with the same target and key to disconnect it. For instance, a Combine RGB node accepts red, green, blue, alpha and base maps. The editor validates graph dependencies and rejects cycles.

The example tool returns the supported mobile representation with coverage information. Some example outputs are partial. Reading an example does not load it into the session or train the model. Only the requested example data is passed to the endpoint during the turn.

Other operations include `set`, `rename`, `bypass`, `output`, `remove` and `timing`. Rewire any consumers and choose another output before removal. Single-operation tools include `add_node`, `set_param`, `add_key`, `connect`, `remove_node`, `remove_key` and `set_timing`. The tools address the mobile registry. Imported desktop-only settings can still require the Original inputs inspector.

### How to verify an edit

The assistant works on a draft. If a tool fails, it receives the error, the count of staged operations and, when available, the relevant parameter schema. The app skips dependent calls in the same reply. The model can inspect the draft, try another tool or split a rejected batch into smaller steps. Cancellation and unresolved writes discard the draft. A valid draft can be offered for review when the model cannot finish within the call budget.

Recoverable tool errors go back to the model with correction hints, including the valid timeline range for frame checks. There is no separate four-error cutoff. The overall round budget, repeated-call protection and two follow-ups for malformed, incomplete or premature final responses still apply. A failed connection cannot carry feedback to the model until a later request succeeds. Temporary connection failures and HTTP 408, 429, 500, 502, 503 or 504 can trigger up to two retries after one and two seconds. Retries can incur model charges. Stopping the turn or leaving chat prevents further requests. Authentication failures require a connection change.

A successful edit commits as one undo step. The app generates the change summary locally and reports whether saving succeeded. Expand the receipt for the transaction ID and before/after values. Model notes can explain a plan or suggest further work. Use the app receipt to verify actual changes. **Undo edit** disappears after an intervening edit or a project reload. A receipt records the original transaction and may describe an earlier state.

For a response without changes, check the local status below the answer. Text from the model can be mistaken. The app never interprets prose or pasted JSON as an executed tool call. The tools cannot run scripts, open arbitrary URLs, delete files, import image bytes, export files or edit other projects.

## Credentials and builds

Standard GitHub Actions builds use a disposable fixture for the provisioning test and publish no assistant credentials. No repository secrets are required. **Forget connection** removes the saved configuration and device key. It does not revoke a credential at your provider.

For a private build on a trusted machine, copy the app's public key from **Model connection → Copy device public key**. Supply it as `AI_DEVICE_PUBLIC_KEY` along with `AI_BASE_URL`, `AI_MODEL` and `AI_API_KEY` in the local environment. Run the following at the repository root with Python's cryptography package, the Android build tools and your signing configuration available.

```sh
set -eu
umask 077
private_dir=$(mktemp -d)
trap 'rm -rf "$private_dir"' EXIT
python3 android/seal.py "$private_dir/assistant.pca"
test -s "$private_dir/assistant.pca"
unset AI_BASE_URL AI_MODEL AI_API_KEY AI_DEVICE_PUBLIC_KEY
SEALED_ASSISTANT="$private_dir/assistant.pca" bash android/build.sh
```

Use a higher BUILD_CODE and the same Android signing identity. The envelope uses Android Keystore RSA-OAEP to wrap a random AES-GCM key for this installation. Keep private builds and their outputs private. A connection set in the native form takes precedence over a bundled configuration. Reinstalling the app or clearing its data loses the device key and local drafts.

## Graph points and geometry

Use read_project to inspect points. In validate_edit or edit_project, use `{"op":"point","label":"Origin","x":108,"y":16}` to create or move a point and `{"op":"remove_point","label":"Origin"}` to delete it. Coordinates are whole pixels, positive right/down, −2048 to 2048. Center and Custom are reserved. The graph stores up to 32 unique labels. These edits change placement metadata. Verify them by reading points. They leave the standalone image unchanged. Stage follow controls are manual.

Use pixel_line with inclusive x1, y1, x2, y2 and pixel_shape with top-left x, y and size w, h in pixels. The older line_2points uses percentages.
