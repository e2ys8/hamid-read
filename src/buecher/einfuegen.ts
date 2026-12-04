// Karten aus Gemini Notebook (früher NotebookLM) einfügen: Text im Format F:/A:/Quelle: in Kartenvorschläge zerlegen.
import { db, neueId } from '../db'
import type { BuchKarte } from '../types'

export const AUFTRAG = `Erstelle aus unserem bisherigen Gespräch Lernkarten für mich. Nimm jede meiner Fragen und die wichtigsten Punkte deiner Antworten. Schreib genau in diesem Format, ohne Einleitung und ohne weiteren Text:

F: <Frage>
A: <knappe Antwort, höchstens drei Sätze>
Quelle: <Titel der Quelle, Seite oder Kapitel>

Wenn ich einen Begriff oder eine These mit eigenen Worten erklären soll, schreib statt „F:“ ein „E:“ mit dem Begriff.
Lass zwischen den Karten eine Leerzeile.`

export type Entwurf = { typ: BuchKarte['typ']; q: string; a: string; quelle?: string }

// Nur mit Doppelpunkt, damit z. B. „E. H. Gombrich …“ in einer Antwort nicht als neue Karte gilt
const SCHLUESSEL: [RegExp, 'q' | 'e' | 'a' | 'quelle'][] = [
  [/^(?:f|frage|q|question)\s*\d*\s*:\s*/i, 'q'],
  [/^(?:e|erklären|erklaeren|begriff|these)\s*\d*\s*:\s*/i, 'e'],
  [/^(?:a|antwort|answer)\s*\d*\s*:\s*/i, 'a'],
  [/^(?:quelle|quellen|source)\s*:\s*/i, 'quelle'],
]

/** Zerlegt eingefügten Text in Kartenentwürfe. Tolerant gegenüber Nummerierung, Markdown und Zitatzeichen. */
export function zerlege(text: string): Entwurf[] {
  const out: Entwurf[] = []
  let akt: Partial<Entwurf> & { feld?: 'q' | 'a' | 'quelle' } = {}
  const fertig = () => {
    if (akt.q?.trim() && akt.a?.trim()) out.push({ typ: akt.typ ?? 'wissen', q: akt.q.trim(), a: akt.a.trim(), quelle: akt.quelle?.trim() || undefined })
    akt = {}
  }
  for (const roh of text.replace(/\r/g, '').split('\n')) {
    // Markdown-Fett, Aufzählungszeichen, Nummern und Zitatzeichen am Anfang entfernen
    const z = roh.replace(/\*\*|__/g, '').replace(/^\s*(?:>\s*)?(?:[-*•]\s+|\d+[.)]\s+)?/, '').trimEnd()
    const treffer = SCHLUESSEL.find(([re]) => re.test(z))
    if (treffer) {
      const [re, k] = treffer
      const wert = z.replace(re, '')
      if (k === 'q' || k === 'e') { fertig(); akt = { typ: k === 'e' ? 'erklaeren' : 'wissen', q: wert, feld: 'q' } }
      else { akt[k] = wert; akt.feld = k }
    } else if (z.trim() && akt.feld) {
      akt[akt.feld] = (akt[akt.feld] ? akt[akt.feld] + '\n' : '') + z.trim()
    }
  }
  fertig()
  return out
}

/** Legt die Entwürfe als Vorschläge (noch nicht im Lernplan) an. Doppelte Fragen werden übersprungen. */
export async function alsVorschlaege(buchId: string, entwuerfe: Entwurf[]): Promise<{ neu: number; doppelt: number }> {
  const vorhanden = new Set((await db.buchkarten.where('buchId').equals(buchId).toArray()).filter((k) => !k.deleted).map((k) => k.q.trim().toLowerCase()))
  const now = Date.now()
  let neu = 0, doppelt = 0
  for (const e of entwuerfe) {
    if (vorhanden.has(e.q.toLowerCase())) { doppelt++; continue }
    vorhanden.add(e.q.toLowerCase())
    await db.buchkarten.put({ id: neueId(), buchId, typ: e.typ, q: e.q, a: e.a, quelle: e.quelle, status: 'vorschlag', herkunft: 'ki', updatedAt: now + neu })
    neu++
  }
  return { neu, doppelt }
}
