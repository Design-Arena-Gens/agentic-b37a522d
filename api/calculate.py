import ast
import json
import operator
from http.server import BaseHTTPRequestHandler
from typing import Any
from urllib.parse import parse_qs, urlparse


class handler(BaseHTTPRequestHandler):
  def do_GET(self) -> None:
    query = parse_qs(urlparse(self.path).query)
    raw_expression = query.get("expression", [""])[0]

    if not raw_expression.strip():
      self._write_response(
        400, {"error": "The 'expression' query parameter is required."}
      )
      return

    try:
      result = evaluate_expression(raw_expression)
    except ZeroDivisionError:
      self._write_response(400, {"error": "Division by zero is not allowed."})
      return
    except ValueError as exc:
      self._write_response(400, {"error": str(exc)})
      return
    except Exception:
      self._write_response(400, {"error": "Invalid expression."})
      return

    self._write_response(200, {"result": format_number(result)})

  def log_message(self, format: str, *args: Any) -> None:
    return

  def _write_response(self, status_code: int, payload: dict[str, Any]) -> None:
    body = json.dumps(payload).encode("utf-8")
    self.send_response(status_code)
    self.send_header("Content-Type", "application/json; charset=utf-8")
    self.send_header("Content-Length", str(len(body)))
    self.end_headers()
    self.wfile.write(body)


ALLOWED_OPERATORS: dict[type[ast.AST], Any] = {
  ast.Add: operator.add,
  ast.Sub: operator.sub,
  ast.Mult: operator.mul,
  ast.Div: operator.truediv,
  ast.Mod: operator.mod
}

ALLOWED_UNARY_OPERATORS: dict[type[ast.AST], Any] = {
  ast.UAdd: operator.pos,
  ast.USub: operator.neg
}


def evaluate_expression(expression: str) -> float:
  try:
    parsed = ast.parse(expression, mode="eval")
  except SyntaxError as exc:
    raise ValueError("Invalid expression syntax.") from exc

  return float(_evaluate_node(parsed.body))


def _evaluate_node(node: ast.AST) -> float:
  if isinstance(node, ast.BinOp):
    operator_fn = ALLOWED_OPERATORS.get(type(node.op))
    if operator_fn is None:
      raise ValueError("Unsupported operator used in expression.")
    left = _evaluate_node(node.left)
    right = _evaluate_node(node.right)
    return operator_fn(left, right)

  if isinstance(node, ast.UnaryOp):
    operator_fn = ALLOWED_UNARY_OPERATORS.get(type(node.op))
    if operator_fn is None:
      raise ValueError("Unsupported unary operator used in expression.")
    operand = _evaluate_node(node.operand)
    return operator_fn(operand)

  if isinstance(node, ast.Num):  # type: ignore[attr-defined]
    return float(node.n)  # type: ignore[attr-defined]

  if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
    return float(node.value)

  raise ValueError("Unsupported expression element encountered.")


def format_number(value: float) -> str:
  if value.is_integer():
    return str(int(value))
  return f"{value:.10g}"
