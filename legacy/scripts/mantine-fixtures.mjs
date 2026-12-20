// Select the unchanged case body from the reviewed, checked-in fixture. The
// other cases are removed at build time so their controls aren't downloaded
// when someone opens just one demo.
import ts from "typescript";

export function mantineVariants(source, path) {
  const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const dispatch = [];
  const visit = (node) => {
    if (ts.isSwitchStatement(node) && ts.isIdentifier(node.expression) && node.expression.text === "id") dispatch.push(node);
    ts.forEachChild(node, visit);
  };
  visit(ast);
  if (dispatch.length !== 1) throw new Error("Expected one Mantine ID dispatch: " + path);
  const clauses = dispatch[0].caseBlock.clauses;
  const fallback = clauses.at(-1);
  if (!fallback || !ts.isDefaultClause(fallback)) throw new Error("Expected final default clause: " + path);
  const closesCase = (statement) => {
    if (!statement) return false;
    if (ts.isBlock(statement)) return closesCase(statement.statements.at(-1));
    return ts.isReturnStatement(statement) || ts.isBreakStatement(statement) || ts.isThrowStatement(statement);
  };
  const entries = new Map();
  for (const clause of clauses.slice(0, -1)) {
    if (!ts.isCaseClause(clause) || !ts.isStringLiteral(clause.expression) || !closesCase(clause.statements.at(-1))) {
      throw new Error("Cannot independently compile Mantine case without changing behavior: " + path);
    }
    const id = clause.expression.text;
    if (!/^[a-z0-9-]+$/.test(id) || entries.has(id)) throw new Error("Invalid Mantine fixture ID: " + id);
    entries.set(id, source.slice(0, clauses.pos) + "\n" + clause.getText(ast) + "\n" +
      fallback.getText(ast) + "\n" + source.slice(clauses.end) + "\nstart(" + JSON.stringify(id) + ");\n");
  }
  if (entries.size === 0) throw new Error("No Mantine fixtures: " + path);
  return entries;
}
