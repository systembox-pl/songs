// Gramatyka wg języka. Nowy język: lib/grammar/<lang>.ts z tym samym interfejsem (Grammar) + wpis poniżej.
import type { Lang } from "../markets"
import { currentMarket } from "../markets"
import { grammarPl } from "./pl"
import type { Grammar } from "./types"

const GRAMMARS: Record<Lang, Grammar> = { pl: grammarPl }
export const grammar = (lang: Lang = currentMarket().lang): Grammar => GRAMMARS[lang]
export type { Forms, Grammar } from "./types"
