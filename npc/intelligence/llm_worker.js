/* NPC intelligence - local inference worker v0.1
 *
 * WebLLM runs entirely inside this module worker, so token generation never blocks
 * the game UI. The main thread talks to it through WebWorkerMLCEngine; there is no
 * network client here and no fallback to a remote inference service.
 *
 * The vendor bundle is served from npc/vendor/web-llm (WebLLM 0.2.89, Apache-2.0).
 */
import { WebWorkerMLCEngineHandler } from "../vendor/web-llm/index.js";

const handler = new WebWorkerMLCEngineHandler();

self.onmessage = (event) => {
  handler.onmessage(event);
};
