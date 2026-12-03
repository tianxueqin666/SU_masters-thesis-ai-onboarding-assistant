"""Figure: the implemented architecture and request path. Renders two font variants."""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
import os

OUT = '/home/claude/figures'
os.makedirs(OUT, exist_ok=True)
MM = 1 / 25.4
P = dict(strong='#104281', mid='#3987e5', soft='#9ec5f4', pale='#eef4fd',
         accent='#eb6834', accent_pale='#fdeee7', ink='#0b0b0b', ink2='#52514e',
         line='#c9c8c3', surf='#ffffff')

VARIANTS = [('sans', 'DejaVu Sans', 'DejaVu Sans Mono'),
            ('serif', 'Latin Modern Roman', 'Latin Modern Mono')]


def build(tag, FAM, MONO):
    plt.rcParams.update({'font.family': FAM, 'text.color': P['ink'],
                         'figure.facecolor': P['surf'], 'axes.facecolor': P['surf'],
                         'savefig.facecolor': P['surf'], 'pdf.fonttype': 42})
    W, H = 170, 170
    fig, ax = plt.subplots(figsize=(W * MM, H * MM))
    ax.set_xlim(0, W); ax.set_ylim(0, H); ax.set_aspect('equal'); ax.axis('off')
    fig.subplots_adjust(left=0, right=1, top=1, bottom=0)

    def box(x, y, w, h, fc, ec=None, lw=0.9, r=1.2):
        ax.add_patch(FancyBboxPatch((x, y), w, h,
                     boxstyle=f'round,pad=0,rounding_size={r}', facecolor=fc,
                     edgecolor=ec or fc, linewidth=lw, zorder=2))

    def t(x, y, s, size=6.8, color=None, weight='normal', ha='center',
          va='center', style='normal', mono=False):
        ax.text(x, y, s, fontsize=size, color=color or P['ink'], weight=weight,
                ha=ha, va=va, style=style, zorder=4, linespacing=1.4,
                fontfamily=MONO if mono else FAM)

    def band_head(x, y, s, color):
        t(x, y, s, 7.8, color, 'bold', ha='left')

    def arrow(p1, p2, color, lw=1.0, rad=0.0):
        ax.add_patch(FancyArrowPatch(p1, p2, arrowstyle='-|>', mutation_scale=8,
                     color=color, linewidth=lw,
                     connectionstyle=f'arc3,rad={rad}', shrinkA=0, shrinkB=0,
                     zorder=3))

    LX, LW = 3.0, 112.0
    RX, RW = 121.0, 46.0

    # ---- web client
    cy, ch = 154.0, 14.0
    box(LX, cy, LW, ch, P['pale'], P['soft'], 1.1)
    band_head(LX + 3, cy + ch - 3.8, 'Web client', P['mid'])
    t(LX + LW / 2, cy + 4.6,
      'React single-page application hosted by Lovable\n'
      'Checklist · knowledge library · team page · assistant', 6.8)

    # ---- server band
    sy, sh = 34.0, 106.0
    box(LX, sy, LW, sh, P['surf'], P['strong'], 1.3)
    band_head(LX + 3, sy + sh - 4.0, 'Server-side function', P['strong'])
    t(LX + 41, sy + sh - 4.0, 'assistant.server.ts', 6.8, P['strong'], ha='left',
      mono=True)

    # step 1
    r1y, r1h = 114.0, 20.0
    box(LX + 3, r1y, LW - 6, r1h, P['mid'], P['mid'], 0.9, r=1.0)
    t(LX + 6, r1y + r1h - 3.8, '1', 7.0, P['surf'], 'bold', ha='left')
    t(LX + 10, r1y + r1h - 3.8, 'matchDocumentsScored', 7.0, P['surf'], 'bold',
      ha='left', mono=True)
    t(LX + 6, r1y + r1h - 7.4,
      'Deterministic keyword and stem matching; no embeddings.\n'
      'phrase +3 · token +2 · stem +2 · title +2 · alias +5 · fuzzy +2 (not strong)\n'
      'The three highest-scoring documents with a score above zero are kept.',
      6.4, P['pale'], ha='left', va='top')

    # step 2
    dy, dh = 78.0, 30.0
    box(LX + 3, dy, LW - 6, dh, P['pale'], P['soft'], 1.0, r=1.0)
    t(LX + 6, dy + dh - 3.6, '2   Coverage decision', 7.0, P['strong'], 'bold',
      ha='left')
    bw = (LW - 6 - 2 * 2.5) / 3
    cells = [('matched = 0', 'model not called',
              'Fixed text is returned\nbefore the gateway.',
              P['strong'], P['surf'], P['soft']),
             ('weakMatch: strong < 4', 'model called',
              'Four generic documents\nare injected first; relevance\n'
              'is left to the model.',
              P['accent'], P['surf'], P['accent']),
             ('otherwise', 'model called',
              'The retrieved documents\nare passed to the model.',
              P['surf'], P['ink'], P['soft'])]
    for i, (h1, h2, body, fc, tc, ec) in enumerate(cells):
        x = LX + 3 + i * (bw + 2.5)
        box(x, dy + 1.5, bw, dh - 7.0, fc, ec, 1.1, r=1.0)
        t(x + bw / 2, dy + dh - 8.4, h1, 6.5, tc, 'bold', mono=True)
        t(x + bw / 2, dy + dh - 11.6, h2, 6.5, tc, 'bold')
        t(x + bw / 2, dy + dh - 14.6, body, 6.2, tc, va='top')

    # steps 3 and 4
    c3y, c3h = 44.0, 28.0
    hw = (LW - 6 - 3.0) / 2
    box(LX + 3, c3y, hw, c3h, P['surf'], P['strong'], 1.0, r=1.0)
    t(LX + 6, c3y + c3h - 3.6, '3', 7.0, P['strong'], 'bold', ha='left')
    t(LX + 10, c3y + c3h - 3.6, 'classifyGap(question)', 7.0, P['strong'], 'bold',
      ha='left', mono=True)
    t(LX + 6, c3y + c3h - 7.4,
      'Regular expressions over the question\n'
      'text. "who owns", "who decides" →\n'
      'human_routing; policy terms →\n'
      'doc_gap; no match → doc_gap.',
      6.2, P['ink2'], ha='left', va='top')
    box(LX + 3 + hw + 3.0, c3y, hw, c3h, P['surf'], P['strong'], 1.0, r=1.0)
    t(LX + 6 + hw + 3.0, c3y + c3h - 3.6, '4', 7.0, P['strong'], 'bold', ha='left')
    t(LX + 10 + hw + 3.0, c3y + c3h - 3.6, 'Signals from metadata', 7.0,
      P['strong'], 'bold', ha='left')
    t(LX + 6 + hw + 3.0, c3y + c3h - 7.4,
      'isStale: now − lastConfirmed > 91 days\n'
      'renders the amber badge "Needs review\n'
      '· > 3 months old" on the source card.\n\n'
      'A contractor viewing a document flagged\n'
      'access_restricted is told to confirm\n'
      'access with their project lead.',
      6.2, P['ink2'], ha='left', va='top')
    t(LX + LW / 2, 39.0,
      'Steps 3 and 4 run on the question and the document metadata; '
      'neither consults the model.',
      6.1, P['accent'], style='italic')

    # ---- model
    my, mh = 6.0, 14.0
    box(LX, my, LW, mh, P['strong'], P['strong'], 1.1)
    band_head(LX + 3, my + mh - 3.8, 'Language model', P['soft'])
    t(LX + LW / 2, my + 4.6,
      'openai/gpt-5.6-sol  ·  Lovable AI Gateway, SSE  ·  reasoning effort "low"\n'
      'Returns {mode, answer, sourceIds, gapTopic}. gapTopic is parsed but never used.',
      6.6, P['surf'])

    # ---- knowledge base
    ky, kh = 112.0, 42.0
    box(RX, ky, RW, kh, P['pale'], P['soft'], 1.1)
    band_head(RX + 3, ky + kh - 4.0, 'Knowledge base', P['mid'])
    t(RX + 3, ky + kh - 8.0,
      'Supabase / PostgreSQL.\n\n'
      'Formal policies and process\nguides, plus a smaller set\n'
      'recording what colleagues do.\n\n'
      'Each document carries a\nlastConfirmed date, a scope\n(company or department)\n'
      'and an access_restricted\nflag.',
      6.3, P['ink2'], ha='left', va='top')

    # ---- records
    ry2, rh2 = 44.0, 56.0
    box(RX, ry2, RW, rh2, P['accent_pale'], P['accent'], 1.1)
    band_head(RX + 3, ry2 + rh2 - 4.0, 'What is recorded', P['accent'])
    t(RX + 3, ry2 + rh2 - 9.0,
      'chat_messages\n'
      '   response_mode  (model)\n'
      '   gap_type  (classifyGap)\n'
      '   staleness_shown\n'
      '   access_note_shown',
      6.1, P['ink2'], ha='left', va='top', mono=True)
    t(RX + 3, ry2 + 20.0,
      'knowledge_gaps — the review\nqueue, one row per unresolved\nquestion.',
      6.3, P['ink2'], ha='left', va='top')

    # ---- arrows
    arrow((LX + 26, cy - 0.6), (LX + 26, sy + sh + 0.6), P['ink2'], 1.2)
    t(LX + 28.5, (cy + sy + sh) / 2, 'question, history,\nemployee profile', 6.2,
      P['ink2'], ha='left')
    arrow((LX + 88, sy + sh + 0.6), (LX + 88, cy - 0.6), P['mid'], 1.2)
    t(LX + 85.5, (cy + sy + sh) / 2, 'answer, source cards,\namber badge', 6.2,
      P['mid'], ha='right')
    ax.add_patch(FancyArrowPatch((LX + LW + 0.6, r1y + r1h / 2),
                 (RX - 0.6, ky + 14.0), arrowstyle='<|-|>', mutation_scale=8,
                 color=P['mid'], linewidth=1.0,
                 connectionstyle='arc3,rad=-0.12', shrinkA=0, shrinkB=0, zorder=3))
    arrow((LX + 26, sy - 0.6), (LX + 26, my + mh + 0.6), P['strong'], 1.2)
    t(LX + 28.5, (sy + my + mh) / 2,
      'question + retained documents\n+ system prompt (Appendix C)', 6.2,
      P['ink2'], ha='left')
    arrow((LX + 88, my + mh + 0.6), (LX + 88, sy - 0.6), P['strong'], 1.2)
    arrow((LX + LW + 0.6, ry2 + rh2 - 16.0), (RX - 0.6, ry2 + rh2 - 16.0),
          P['accent'], 1.1)

    name = f'fig_architecture_impl_{tag}'
    fig.savefig(f'{OUT}/{name}.png', dpi=300, bbox_inches='tight', pad_inches=0.04)
    fig.savefig(f'{OUT}/{name}.pdf', bbox_inches='tight', pad_inches=0.04)
    plt.close(fig)
    print('wrote', name)


for tag, fam, mono in VARIANTS:
    build(tag, fam, mono)
