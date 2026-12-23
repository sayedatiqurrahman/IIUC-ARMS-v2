import pathlib

# ---------------- templates page ----------------
p = pathlib.Path('app/studio/certificates/templates/page.tsx'); s = p.read_text(encoding='utf-8')
def rep(a, b):
    global s
    assert a in s, a[:70]
    s = s.replace(a, b, 1)

# remove Start from Contributor Design button
cb_start = s.index('            <button onClick={openContributorTheme}')
cb_end = s.index('</button>', cb_start) + len('</button>')
s = s[:cb_start] + s[cb_end:]

# state
rep("  const [creating, setCreating] = useState(false);",
    "  const [creating, setCreating] = useState(false);\n  const [createStep, setCreateStep] = useState<'choice' | 'edit'>('edit');\n  const [visualFullscreen, setVisualFullscreen] = useState(false);")

# openCreate -> choice step; openEdit -> edit step
rep("""    resetPreviewCustoms();
    setCreating(true);
  }

  function openContributorTheme() {""",
    """    resetPreviewCustoms();
    setCreateStep('choice');
    setVisualFullscreen(false);
    setCreating(true);
  }

  function openContributorTheme() {""")

rep("""    resetPreviewCustoms();
    // Designs created in the visual editor carry their theme settings inside""",
    """    resetPreviewCustoms();
    setCreateStep('edit');
    // Designs created in the visual editor carry their theme settings inside""")

# ?mode=visual opens fullscreen editor directly
rep("""      if (params.get('mode') === 'visual') {
        openCreate();
        setVisual(true);""",
    """      if (params.get('mode') === 'visual') {
        openCreate();
        setCreateStep('edit');
        setVisual(true);
        setVisualFullscreen(true);""")

# blank starter: truly blank texts
rep("""        text: {
          mainTitle: 'CERTIFICATE',
          subtitle: '',
          intro: 'Proudly presented to',""",
    """        text: {
          mainTitle: '',
          subtitle: '',
          intro: '',""")

# choice modal: wrap toolbar..save row
toolbar_anchor = '            <div className="flex flex-wrap items-center gap-2 mb-4">'
choice_jsx = """            {creating && createStep === 'choice' ? (
              <div className="py-4">
                <p className="text-center text-sm text-dark-text2 mb-5">How do you want to create this certificate design?</p>
                <div className="grid sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
                  <button type="button" onClick={() => { setCreateStep('edit'); setVisual(false); }}
                    className="rounded-2xl border border-dark-border bg-dark-bg p-6 text-left hover:border-qsis/60 hover:bg-dark-bg3 transition cursor-pointer group">
                    <span className="w-12 h-12 rounded-2xl bg-sky-500/15 flex items-center justify-center mb-3"><i className="fas fa-code text-sky-400 text-xl"></i></span>
                    <span className="block text-base font-bold text-dark-text group-hover:text-qsis transition">HTML / CSS Editor</span>
                    <span className="block text-xs text-dark-text2 mt-1">Code panel — write the certificate markup &amp; CSS yourself, import a single-file theme, download the example.</span>
                  </button>
                  <button type="button" onClick={() => { setCreateStep('edit'); startBlankVisualTheme(); setVisual(true); setVisualFullscreen(true); }}
                    className="rounded-2xl border-2 border-qsis bg-qsis/10 p-6 text-left hover:bg-qsis/20 transition cursor-pointer group relative">
                    <span className="absolute top-3 right-3 text-[0.6rem] font-bold px-2 py-0.5 rounded-full bg-qsis text-white">RECOMMENDED</span>
                    <span className="w-12 h-12 rounded-2xl bg-qsis/20 flex items-center justify-center mb-3"><i className="fas fa-pencil-ruler text-qsis text-xl"></i></span>
                    <span className="block text-base font-bold text-dark-text">Visual Editor (Canva-style)</span>
                    <span className="block text-xs text-dark-text2 mt-1">Full-window panel — click any text on the certificate and type. Blank canvas pre-wired with recipient name, event, dates, certificate ID, QR &amp; signatories. No code needed.</span>
                  </button>
                </div>
                <p className="text-center mt-5">
                  <button type="button" onClick={() => { setCreating(false); setEditing(null); }} className="text-xs text-dark-text3 hover:text-dark-text bg-transparent border-none cursor-pointer">Cancel</button>
                </p>
              </div>
            ) : (
            <>
"""
assert toolbar_anchor in s
s = s.replace(toolbar_anchor, choice_jsx + toolbar_anchor, 1)

# close the conditional after Save row
save_tail = """              <button onClick={handleSave} disabled={saving} className="flex-1 px-3 py-2.5 rounded-lg bg-qsis text-white text-sm font-semibold hover:brightness-110 transition disabled:opacity-50">
                <i className="fas fa-save mr-1"></i>Save Design
              </button>
            </div>"""
assert save_tail in s
s = s.replace(save_tail, save_tail + "\n            </>\n            )}", 1)

# visual segmented button opens fullscreen
rep("""                    onClick={() => setVisual(true)}""",
    """                    onClick={() => { setVisual(true); setVisualFullscreen(true); }}""")

# inline visual branch -> launch card (fullscreen is the editor surface now)
rep("""                  <VisualCertEditor theme={visualTheme} onChange={setVisualTheme} cert={previewCert} onBlank={startBlankVisualTheme} />""",
    """                  <button type="button" onClick={() => setVisualFullscreen(true)}
                    className="w-full rounded-xl border-2 border-dashed border-qsis/50 bg-qsis/5 p-5 text-center hover:bg-qsis/10 transition cursor-pointer group">
                    <i className="fas fa-pencil-ruler text-qsis text-2xl mb-2 block"></i>
                    <span className="block text-sm font-bold text-dark-text">Open Full-Screen Visual Editor</span>
                    <span className="block text-[0.7rem] text-dark-text2 mt-1">Canva-style panel — click any text on the certificate and type. Blank canvas with name, event, dates, ID, QR &amp; signatories pre-wired.</span>
                  </button>""")

# fullscreen overlay after modal block
tail_anchor = """        </div>
      )}
    </div>
  );
}"""
overlay = """        </div>
      )}

      {visualFullscreen && (creating || editing) && (
        <div className="fixed inset-0 z-[80] bg-dark-bg flex flex-col">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-dark-border flex-wrap shrink-0">
            <span className="text-sm font-bold text-dark-text"><i className="fas fa-pencil-ruler text-qsis mr-2"></i>Visual Editor</span>
            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Design name *"
              className="px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-sm outline-none focus:border-qsis w-56" />
            <select value={scope} onChange={e => setScope(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis">
              <option value="global">Global</option>
              <option value="club">Club</option>
              <option value="studio">Studio</option>
              <option value="contributor">Contributor</option>
            </select>
            <label className="flex items-center gap-1.5 text-xs text-dark-text2 cursor-pointer">
              <input type="checkbox" checked={isPublished} onChange={e => setIsPublished(e.target.checked)} className="accent-emerald-500" />
              <span><i className="fas fa-globe text-emerald-400 mr-1"></i>Publish publicly</span>
            </label>
            <span className="flex-1"></span>
            <button onClick={() => setVisualFullscreen(false)}
              className="px-3.5 py-2 rounded-lg border border-dark-border text-dark-text2 text-xs font-semibold hover:text-dark-text transition cursor-pointer bg-dark-bg2">
              <i className="fas fa-compress mr-1"></i>Back to editor
            </button>
            <button onClick={handleSave} disabled={saving}
              className="px-4 py-2 bg-qsis text-white rounded-lg text-sm font-bold hover:opacity-90 transition disabled:opacity-50 cursor-pointer border-none">
              {saving ? <><i className="fas fa-spinner fa-spin mr-1"></i>Saving…</> : <><i className="fas fa-save mr-1"></i>Save Design</>}
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <VisualCertEditor theme={visualTheme} onChange={setVisualTheme} cert={previewCert} onBlank={startBlankVisualTheme} />
          </div>
        </div>
      )}
    </div>
  );
}"""
assert tail_anchor in s
s = s.replace(tail_anchor, overlay, 1)

p.write_text(s, encoding='utf-8'); print('ok templates page')
