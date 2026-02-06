"use client";

import { useCallback, useMemo, useState } from "react";

type HistoryEntry = {
  expression: string;
  result: string;
};

const keypad = [
  ["7", "8", "9", "÷"],
  ["4", "5", "6", "×"],
  ["1", "2", "3", "-"],
  ["0", ".", "=", "+"],
  ["C", "⌫", "(", ")"]
];

const operators = new Set(["+", "-", "×", "÷"]);

export default function Page() {
  const [expression, setExpression] = useState<string>("");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const display = useMemo(() => {
    if (isLoading) {
      return "…";
    }

    return expression || "0";
  }, [expression, isLoading]);

  const handleClear = useCallback(() => {
    setExpression("");
  }, []);

  const handleBackspace = useCallback(() => {
    setExpression((prev) => prev.slice(0, -1));
  }, []);

  const append = useCallback((value: string) => {
    setExpression((prev) => {
      if (!prev && operators.has(value)) {
        return "";
      }

      if (operators.has(value) && prev) {
        const last = prev[prev.length - 1];
        if (operators.has(last)) {
          return prev.slice(0, -1) + value;
        }
      }

      return prev + value;
    });
  }, []);

  const normalize = useCallback((expr: string) => {
    return expr.replace(/×/g, "*").replace(/÷/g, "/");
  }, []);

  const handleEquals = useCallback(async () => {
    const normalized = normalize(expression);
    if (!normalized.trim()) {
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(
        `/api/calculate?expression=${encodeURIComponent(normalized)}`
      );
      if (!response.ok) {
        throw new Error("Failed to evaluate expression.");
      }

      const data = (await response.json()) as { result: string };
      setHistory((prev) => [
        {
          expression,
          result: data.result
        },
        ...prev
      ]);
      setExpression(data.result);
    } catch (error) {
      setExpression("Error");
    } finally {
      setIsLoading(false);
    }
  }, [expression, normalize]);

  const handleInput = useCallback(
    async (value: string) => {
      if (value === "C") {
        handleClear();
        return;
      }

      if (value === "⌫") {
        handleBackspace();
        return;
      }

      if (value === "=") {
        await handleEquals();
        return;
      }

      append(value);
    },
    [append, handleBackspace, handleClear, handleEquals]
  );

  return (
    <main>
      <h1>Python-Powered Calculator</h1>
      <output className="display" aria-live="polite">
        {display}
      </output>
      <section className="keypad" aria-label="Calculator keypad">
        {keypad.flat().map((key) => (
          <button
            key={key}
            className={[
              "key",
              operators.has(key) ? "operator" : "",
              key === "C" || key === "⌫" ? "action" : ""
            ]
              .filter(Boolean)
              .join(" ")}
            type="button"
            onClick={() => void handleInput(key)}
          >
            {key}
          </button>
        ))}
      </section>
      {history.length > 0 && (
        <section className="history" aria-label="Calculation history">
          <span className="history-title">History</span>
          {history.slice(0, 5).map((entry, index) => (
            <div key={`${entry.expression}-${index}`}>
              {entry.expression} = {entry.result}
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
