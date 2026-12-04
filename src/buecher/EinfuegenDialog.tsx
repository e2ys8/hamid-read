// Dialog: Auftrag für Gemini Notebook kopieren, Ergebnis einfügen, Vorschau, als Vorschläge übernehmen.
import { useMemo, useState } from 'react'
import { AUFTRAG, zerlege, alsVorschlaege } from './einfuegen'
import { TYP_NAMEN } from './farben'

export function EinfuegenDialog({ buchId, onFertig }: { buchId: string; onFertig: (n?: number) => void }) {
  const [text, setText] = useState('')
  const [kopiert, setKopiert] = useState(false)
  const [meldung, setMeldung] = useState('')
  const entwuerfe = useMemo(() => zerlege(text), [text])
  const kopieren = async () => {
    try { await navigator.clipboard.writeText(AUFTRAG); setKopiert(true); setTimeout(() => setKopiert(false), 2500) }
    catch { setMeldung('Kopieren ging nicht – bitte den Auftrag oben markieren und selbst kopieren.') }
  }
  const uebernehmen = async () => {
    const r = await alsVorschlaege(buchId, entwuerfe)
    if (r.doppelt && !r.neu) { setMeldung(r.doppelt === 1 ? 'Diese Karte gibt es schon.' : `Alle ${r.doppelt} Karten gibt es schon.`); return }
    onFertig(r.neu)
  }
  return (
    <div className="modal-hg" onClick={() => onFertig()}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="kopf" style={{ paddingRight: 0, marginBottom: 8 }}><h2 style={{ margin: 0, flex: 1 }}>Aus Gemini Notebook einfügen</h2>
          <button className="leise" onClick={() => onFertig()}>✕</button></div>
        <p className="gedimmt klein" style={{ marginTop: 0 }}>1. Diesen Auftrag am Ende einer Sitzung in Gemini Notebook schicken:</p>
        <pre className="auftrag">{AUFTRAG}</pre>
        <button className="knopf klein" onClick={kopieren}>{kopiert ? 'Kopiert ✓' : 'Auftrag kopieren'}</button>
        <label style={{ marginTop: 18 }}>2. Die Antwort von Gemini Notebook hier einfügen</label>
        <textarea value={text} onChange={(e) => { setText(e.target.value); setMeldung('') }} style={{ minHeight: 160 }} placeholder={'F: …\nA: …\nQuelle: …'} />
        {text.trim() && <>
          <p className="klein" style={{ marginBottom: 6 }}>{entwuerfe.length ? `${entwuerfe.length} Karten erkannt:` : 'Keine Karten erkannt. Jede Karte braucht eine Zeile mit „F:“ (oder „E:“) und eine mit „A:“.'}</p>
          <div className="vorschau">{entwuerfe.map((e, i) => (
            <div key={i} className="vorschau-karte">
              <div className="gedimmt klein">{TYP_NAMEN[e.typ]}{e.quelle && ` · ${e.quelle}`}</div>
              <b>{e.q}</b><div className="gedimmt" style={{ whiteSpace: 'pre-wrap' }}>{e.a}</div>
            </div>))}
          </div>
        </>}
        {meldung && <div className="hinweis">{meldung}</div>}
        <div className="zeile" style={{ marginTop: 16 }}>
          <button className="knopf haupt" disabled={!entwuerfe.length} onClick={uebernehmen}>{entwuerfe.length || ''} als Vorschläge übernehmen</button>
          <span className="gedimmt klein">Sie kommen erst in den Lernplan, wenn du sie annimmst.</span>
        </div>
      </div>
    </div>
  )
}
