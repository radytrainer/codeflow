/** Runs inside Pyodide. It only parses with Python's own `ast` module and never executes the source. */
export const PYTHON_AST_SCRIPT = `
import ast, json

def __cf_dump(n):
    if isinstance(n, ast.Constant):
        v = n.value
        kind = type(v).__name__
        if kind == 'int' and abs(v) > 9007199254740991:
            kind = 'bigint'
        return {'_t': 'Constant', 'kind': kind, 'value': v if kind in ('int', 'float', 'str', 'bool') else None, 'lineno': n.lineno, 'col_offset': n.col_offset}
    if isinstance(n, ast.AST):
        d = {'_t': type(n).__name__}
        for f in n._fields:
            d[f] = __cf_dump(getattr(n, f, None))
        if hasattr(n, 'lineno'):
            d['lineno'] = n.lineno
            d['col_offset'] = n.col_offset
        return d
    if isinstance(n, list):
        return [__cf_dump(x) for x in n]
    return n if isinstance(n, (str, int, bool)) or n is None else str(n)

def __cf_parse(source):
    try:
        return json.dumps({'ast': __cf_dump(ast.parse(source))})
    except SyntaxError as e:
        return json.dumps({'error': {'message': e.msg, 'line': e.lineno, 'column': e.offset}})
    except (RecursionError, MemoryError, ValueError) as e:
        return json.dumps({'error': {'message': 'The code is too complex to read', 'line': 1, 'column': 1}})
`;
