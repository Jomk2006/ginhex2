/* Runs learner Python off the main thread so an infinite loop can be killed (worker.terminate())
   instead of freezing the tab. Served same-origin (CSP worker-src 'self').
   Protocol:  in  {id, code}
              out {type:"started", id} (just before user code runs), then {type:"result", id, output, error}
              out {type:"fatal", id, error} if the runtime itself failed to load. */
const DEFAULT_BASE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
// Only same-origin paths may override the base (used for local testing).
const q = new URLSearchParams(self.location.search).get("base");
const BASE = q && q.startsWith("/") && !q.startsWith("//") ? q : DEFAULT_BASE;

let pyodidePromise = null;
function getPyodide() {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      importScripts(BASE + "pyodide.js");
      return await self.loadPyodide({ indexURL: BASE });
    })();
  }
  return pyodidePromise;
}

self.onmessage = async (e) => {
  const { id, code } = e.data;
  let py;
  try {
    py = await getPyodide();
  } catch (err) {
    pyodidePromise = null;
    self.postMessage({ type: "fatal", id, error: err && err.message ? err.message : "Failed to load the Python runtime." });
    return;
  }
  self.postMessage({ type: "started", id });
  py.runPython("import sys, io\n_genhex_stdout = io.StringIO()\nsys.stdout = _genhex_stdout");
  let error = null;
  try {
    await py.runPythonAsync(code);
  } catch (err) {
    error = err && err.message ? err.message : String(err);
  }
  const output = String(py.runPython("_genhex_stdout.getvalue()"));
  py.runPython("sys.stdout = sys.__stdout__");
  self.postMessage({ type: "result", id, output, error });
};
