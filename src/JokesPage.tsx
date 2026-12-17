import { useMemo, useState } from "react";
import { DEFAULT_JOKES, type Jokes } from "./jokes";

type Props = {
  jokes: Jokes;
  setJokes: React.Dispatch<React.SetStateAction<Jokes>>;
  onClose: () => void;
};

export default function JokesPage({ jokes, setJokes, onClose }: Props) {
  const [newNumber, setNewNumber] = useState("");
  const [newText, setNewText] = useState("");
  const [filter, setFilter] = useState("");

  const numbers = useMemo(() => {
    const keys = Object.keys(jokes)
      .map(Number)
      .filter((n) => jokes[String(n)]?.length > 0)
      .sort((a, b) => a - b);
    if (!filter.trim()) return keys;
    const q = filter.trim().toLowerCase();
    return keys.filter(
      (n) => String(n).includes(q) || jokes[String(n)].some((t) => t.toLowerCase().includes(q))
    );
  }, [jokes, filter]);

  const addJoke = () => {
    const n = parseInt(newNumber, 10);
    const text = newText.trim();
    if (!Number.isInteger(n) || n < 1 || n > 75 || !text) return;
    setJokes((prev) => {
      const key = String(n);
      const list = prev[key] ?? [];
      if (list.includes(text)) return prev;
      return { ...prev, [key]: [...list, text] };
    });
    setNewText("");
  };

  const removeJoke = (n: string, text: string) => {
    setJokes((prev) => {
      const list = (prev[n] ?? []).filter((t) => t !== text);
      const next = { ...prev };
      if (list.length === 0) delete next[n];
      else next[n] = list;
      return next;
    });
  };

  const restoreDefaults = () => setJokes(structuredClone(DEFAULT_JOKES));

  return (
    <div className="theme-backdrop" onClick={onClose}>
      <div
        className="theme-sheet jokes-sheet"
        role="dialog"
        aria-label="Bingo jokes"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="theme-sheet-title">
          Frases de bingo
          <button className="jokes-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="jokes-add">
          <input
            className="jokes-input jokes-input-number"
            type="number"
            min={1}
            max={75}
            placeholder="Nº"
            value={newNumber}
            onChange={(e) => setNewNumber(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addJoke()}
          />
          <input
            className="jokes-input jokes-input-text"
            type="text"
            placeholder="Frase do número…"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addJoke()}
          />
          <button className="btn jokes-add-btn" onClick={addJoke}>
            Adicionar
          </button>
        </div>

        <input
          className="jokes-input jokes-filter"
          type="search"
          placeholder="Buscar número ou frase…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />

        <div className="jokes-list">
          {numbers.length === 0 && (
            <div className="jokes-empty">Nenhuma frase encontrada.</div>
          )}
          {numbers.map((n) => (
            <div className="jokes-row" key={n}>
              <span className="jokes-row-number">{n}</span>
              <div className="jokes-chips">
                {(jokes[String(n)] ?? []).map((text) => (
                  <span className="jokes-chip" key={text}>
                    {text}
                    <button
                      className="jokes-chip-remove"
                      onClick={() => removeJoke(String(n), text)}
                      aria-label={`Remove ${text}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <button className="btn btn-ghost jokes-restore" onClick={restoreDefaults}>
          Restaurar lista padrão
        </button>
      </div>
    </div>
  );
}
