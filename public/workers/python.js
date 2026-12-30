// Runs student Python in Pyodide and reads Python's own syntax tree for conversion.
importScripts("/pyodide/pyodide.js");
const MAX_OUTPUT = 20000;
let parse, run;
const boot = (async () => {
  const py = await loadPyodide({ indexURL: "/pyodide/", jsglobals: { Object, setTimeout: self.setTimeout.bind(self), clearTimeout: self.clearTimeout.bind(self) } });
  // Python has been loaded, so the network is no longer needed.
  for (const name of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts", "indexedDB", "caches", "Worker", "BroadcastChannel", "WebTransport"])
    for (let o = self; o; o = Object.getPrototypeOf(o)) try { delete o[name]; } catch { /* not configurable */ }
  py.runPython(`
import sys, json, random, traceback, builtins
class __CfInput(BaseException): pass
class __CfLimit(BaseException): pass
class __CfOut:
    def __init__(self): self.parts = []; self.size = 0
    def write(self, s):
        self.size += len(s)
        if self.size > ${MAX_OUTPUT}: raise __CfLimit()
        self.parts.append(s)
        return len(s)
    def flush(self): pass
def __cf_run(source, inputs):
    out = __CfOut(); it = iter(json.loads(inputs)); need = [None]
    def ask(prompt=''):
        try: return next(it)
        except StopIteration:
            need[0] = str(prompt); raise __CfInput()
    random.seed(42)
    old = sys.stdout, builtins.input
    sys.stdout = out; builtins.input = ask; error = None; line = None
    try: exec(compile(source, '<program>', 'exec'), {'__name__': '__main__'})
    except __CfInput: pass
    except __CfLimit: error = 'The program produced too much output and was stopped.'
    except SystemExit: pass
    except SyntaxError as e: error = f'SyntaxError: {e.msg}'; line = e.lineno
    except BaseException as e:
        error = f'{type(e).__name__}: {e}'
        for f in traceback.extract_tb(e.__traceback__):
            if f.filename == '<program>': line = f.lineno
    finally: sys.stdout, builtins.input = old
    return json.dumps({'output': ''.join(out.parts), 'need': need[0], 'error': error if need[0] is None else None, 'line': line})
`);
  run = py.globals.get("__cf_run");
  self.definePython = (script) => { py.runPython(script); parse = py.globals.get("__cf_parse"); };
  for (const m of ["js", "pyodide_js"]) py.runPython(`import sys\nsys.modules.pop('${m}', None)`);
  self.postMessage({ type: "ready" });
})().catch((e) => self.postMessage({ type: "failed", message: String(e?.message ?? e) }));

self.onmessage = async ({ data }) => {
  await boot;
  if (data.kind === "parse") {
    if (!parse) self.definePython(data.script);
    return self.postMessage({ type: "ast", id: data.id, json: parse(data.source) });
  }
  const r = JSON.parse(run(data.code, JSON.stringify(data.inputs)));
  const output = r.output ? r.output.replace(/\n$/, "").split("\n") : [];
  self.postMessage(r.need !== null ? { type: "input", prompt: r.need, output } : r.error ? { type: "error", message: r.error, line: r.line ?? undefined, output } : { type: "done", output });
};
