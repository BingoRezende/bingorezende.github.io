export type Jokes = Record<string, string[]>;

// Brazilian bingo number jokes ("frases de bingo"), collected from
// dropsdejogos.uai.com.br and the classic popular tradition.
export const DEFAULT_JOKES: Jokes = {
  "1": ["Começou o jogo", "Ronco do porco"],
  "5": ["Cachorro", "Aperte o cinto"],
  "9": ["Pingo no pé"],
  "10": ["Craque de bola"],
  "11": ["Um atrás do outro", "Entre na fila"],
  "13": ["Deu azar"],
  "16": ["O leão está solto"],
  "17": ["O bicho que pula"],
  "22": ["Dois patinhos na lagoa"],
  "23": ["Meio alegre"],
  "24": ["Rapazinho alegre", "Alegria, alegria"],
  "31": ["Preparem os fogos"],
  "33": ["Idade de Cristo"],
  "38": ["Justiça de Goiás"],
  "45": ["Fim do primeiro tempo"],
  "51": ["Uma boa ideia"],
  "55": ["Dois cachorros do padre", "Dois portugueses numa perna só"],
  "66": ["Um tapa atrás da orelha", "Só falta o sapato", "Duas velhas"],
  "69": ["Um pra cima e outro pra baixo", "Um indo, outro voltando"],
  "75": ["Terminou o jogo"],
};

const STORAGE_KEY = "***";

export function loadJokes(): Jokes {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_JOKES);
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed as Jokes;
    return structuredClone(DEFAULT_JOKES);
  } catch {
    return structuredClone(DEFAULT_JOKES);
  }
}

export function saveJokes(jokes: Jokes): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(jokes));
}

export function jokesFor(jokes: Jokes, n: number): string[] {
  return jokes[String(n)] ?? [];
}
