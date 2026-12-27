// Builds the body away from the page's main thread, so nothing stutters.
importScripts('beast-core.js');
onmessage = e => { const { id, spec } = e.data; try { postMessage({ id, B: Beast.make(spec) }); } catch (err) { postMessage({ id, error: String(err) }); } };
