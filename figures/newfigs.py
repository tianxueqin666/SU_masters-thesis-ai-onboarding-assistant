"""Two new thesis figures, drawn in millimetre coordinates (1 unit = 1 mm).

fig_dsrm_process  — the six DSRM activities as instantiated in this study
fig_architecture  — the layered architecture of the artifact
"""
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

plt.rcParams.update({'font.family': 'DejaVu Sans', 'text.color': P['ink'],
                     'figure.facecolor': P['surf'], 'axes.facecolor': P['surf'],
                     'savefig.facecolor': P['surf'], 'pdf.fonttype': 42})


def canvas(w_mm, h_mm):
    fig, ax = plt.subplots(figsize=(w_mm * MM, h_mm * MM))
    ax.set_xlim(0, w_mm)
    ax.set_ylim(0, h_mm)
    ax.set_aspect('equal')
    ax.axis('off')
    fig.subplots_adjust(left=0, right=1, top=1, bottom=0)
    return fig, ax


def box(ax, x, y, w, h, fc, ec=None, lw=0.9, r=1.2, ls='solid'):
    ax.add_patch(FancyBboxPatch((x, y), w, h,
                                boxstyle=f'round,pad=0,rounding_size={r}',
                                facecolor=fc, edgecolor=ec or fc, linewidth=lw,
                                linestyle=ls, zorder=2))


def t(ax, x, y, s, size=7.0, color=None, weight='normal', ha='center', va='center',
      style='normal'):
    ax.text(x, y, s, fontsize=size, color=color or P['ink'], weight=weight,
            ha=ha, va=va, style=style, zorder=4, linespacing=1.4)


def arrow(ax, p1, p2, color, lw=1.0, rad=0.0, ls='solid'):
    ax.add_patch(FancyArrowPatch(p1, p2, arrowstyle='-|>', mutation_scale=8,
                                 color=color, linewidth=lw, linestyle=ls,
                                 connectionstyle=f'arc3,rad={rad}',
                                 shrinkA=0, shrinkB=0, zorder=3))


def save(fig, name):
    fig.savefig(f'{OUT}/{name}.png', dpi=300, bbox_inches='tight', pad_inches=0.04)
    fig.savefig(f'{OUT}/{name}.pdf', bbox_inches='tight', pad_inches=0.04)
    plt.close(fig)
    print('wrote', name)


# ===================================================== DSRM process
W, H = 170, 130
fig, ax = canvas(W, H)

ACTS = [
    ('1', 'Problem identification\nand motivation', 'Ch. 1–2',
     'Newcomers cannot verify an answer they are given, and\n'
     'three literatures leave that case open. The user least\n'
     'able to check is the intended user.'),
    ('2', 'Define the objectives\nof a solution', '§2.6, §3.2',
     'Four design propositions (DP1–DP4) and the five\n'
     'requirements derived from them, stated before\n'
     'development and reassessed in §4.6.'),
    ('3', 'Design and\ndevelopment', '§4.1–4.4',
     'A layered onboarding environment whose response-\n'
     'control layer holds four mechanisms: confidence gate,\n'
     'gap classifier, staleness signal, access caveat.'),
    ('4', 'Demonstration', '§4.5',
     'Sixteen participants work through four onboarding\n'
     'situations in a fictional organization, choosing which\n'
     'to take and in what order.'),
    ('5', 'Evaluation', '§4.5',
     'Formative evaluation in the FEDS framework, between\n'
     'the artificial and the naturalistic: session records,\n'
     'end-of-situation decisions, a questionnaire and two\n'
     'follow-up interviews.'),
    ('6', 'Communication', 'Ch. 5',
     'This thesis and the final seminar, reporting the four\n'
     'propositions as revised by the evaluation (§5.7) and\n'
     'the mechanisms the evaluation could not reach.'),
]

LX = 22.0                              # left margin reserved for feedback paths
NW, BW_ = 44.0, 11.5                   # name box, badge
DX = LX + BW_ + 1.0 + NW + 2.5         # description box left edge
ROW_H, GAP = 16.0, 2.2
top = H - 11.0

t(ax, LX + BW_ + 4.0, H - 4.0, 'Entry point: problem-centred initiation', 7.4,
  P['accent'], 'bold', ha='left')
arrow(ax, (LX + BW_ / 2, H - 8.0), (LX + BW_ / 2, top + 0.5), P['accent'], 1.2)

rows_y = []
for i, (num, name, ref, desc) in enumerate(ACTS):
    y = top - (i + 1) * ROW_H - i * GAP
    rows_y.append(y + ROW_H / 2)
    col = P['strong'] if i in (2, 4) else P['mid']
    box(ax, LX, y, BW_, ROW_H, col)
    t(ax, LX + BW_ / 2, y + ROW_H / 2, num, 9.5, P['surf'], 'bold')
    box(ax, LX + BW_ + 1.0, y, NW, ROW_H, P['pale'], P['soft'], 0.9)
    t(ax, LX + BW_ + 1.0 + NW / 2, y + ROW_H / 2 + 1.6, name, 7.5, P['strong'], 'bold')
    t(ax, LX + BW_ + 1.0 + NW / 2, y + 3.2, ref, 6.5, P['mid'], 'bold')
    box(ax, DX, y, W - DX, ROW_H, P['surf'], P['line'], 0.9)
    t(ax, DX + 3.0, y + ROW_H / 2, desc, 6.6, P['ink2'], ha='left')
    if i < len(ACTS) - 1:
        arrow(ax, (LX + BW_ / 2, y - 0.3), (LX + BW_ / 2, y - GAP + 0.3), P['ink2'], 0.9)


def elbow(y_from, y_to, xm, color, ls='solid', lw=1.0):
    ax.plot([LX, xm], [y_from, y_from], color=color, lw=lw, ls=ls, zorder=3,
            solid_capstyle='round')
    ax.plot([xm, xm], [y_from, y_to], color=color, lw=lw, ls=ls, zorder=3,
            solid_capstyle='round')
    arrow(ax, (xm, y_to), (LX - 0.4, y_to), color, lw)


elbow(rows_y[4], rows_y[2], 14.0, P['accent'], 'solid', 1.1)
elbow(rows_y[5], rows_y[1], 6.0, P['ink2'], 'dashed', 0.9)

# legend
ly = 5.4
ax.plot([LX, LX + 6], [ly, ly], color=P['accent'], lw=1.1, zorder=3)
t(ax, LX + 8.0, ly, 'Two revision cycles, one of them during data collection', 6.6,
  P['accent'], ha='left')
ax.plot([LX, LX + 6], [ly - 4.2, ly - 4.2], color=P['ink2'], lw=0.9, ls='dashed',
        zorder=3)
t(ax, LX + 8.0, ly - 4.2, 'Requirements reassessed against what the evaluation showed',
  6.6, P['ink2'], ha='left', style='italic')

save(fig, 'fig_dsrm_process')


# ===================================================== layered architecture
W, H = 170, 158
fig, ax = canvas(W, H)

BX, BW = 4.0, 126.0                  # band left edge and width
IX, IW = BX + 4.0, BW - 8.0          # inner content
RCX, RCW = 136.0, 30.0               # recorded column

# ---- band 1
b1y, b1h = H - 24.0, 20.0
box(ax, BX, b1y, BW, b1h, P['pale'], P['line'], 1.0)
t(ax, IX, b1y + b1h - 3.4, 'LAYER 1   ONBOARDING ENVIRONMENT', 7.0, P['mid'], 'bold',
  ha='left')
chips = ['Checklist', 'Knowledge\nlibrary', 'Team page', 'Assistant\n(chat)']
cw = (IW - 3 * 3.0) / 4
for i, c in enumerate(chips):
    x = IX + i * (cw + 3.0)
    on = i == 3
    box(ax, x, b1y + 2.6, cw, 9.5, P['strong'] if on else P['surf'],
        P['strong'] if on else P['soft'], 1.0, r=1.0)
    t(ax, x + cw / 2, b1y + 7.3, c, 7.2, P['surf'] if on else P['ink'],
      'bold' if on else 'normal')

# ---- band 2
b2y, b2h = 48.0, 76.0
box(ax, BX, b2y, BW, b2h, P['strong'], P['strong'], 1.0)
t(ax, IX, b2y + b2h - 3.4, 'LAYER 2   RESPONSE CONTROL', 7.0, P['surf'], 'bold',
  ha='left')

sy, sh = b2y + b2h - 19.0, 12.0
box(ax, IX, sy, IW, sh, P['mid'], P['mid'], 0.9, r=1.0)
t(ax, IX + IW / 2, sy + sh / 2,
  'Server-side function:  retrieve  ·  check last-confirmed dates  ·  classify the gap\n'
  'All of it runs on the result of retrieval, before the model is called',
  7.0, P['surf'], 'bold')

OUTS = [
    ('Retrieval returns\nnothing',
     'The model is never\ncalled. The response\nis fixed text: the\nquestion is not\ncovered.', True),
    ('Returns documents that\nbear without settling',
     'Partly covered. Three\nparts in fixed order:\nwhat is documented,\nwhat is not, and what\nto do about that part.', False),
    ('Returns documents\nthat settle it',
     'A full answer,\ngenerated from the\nretrieved documents\nand citing them.', False),
]
oy, oh = b2y + 24.0, 30.0
ow = (IW - 2 * 3.0) / 3
for i, (head, body, hot) in enumerate(OUTS):
    x = IX + i * (ow + 3.0)
    col = P['accent'] if hot else P['soft']
    box(ax, x, oy, ow, oh, P['surf'], col, 1.3, r=1.0)
    box(ax, x, oy + oh - 8.0, ow, 8.0, col, col, 0.9, r=1.0)
    t(ax, x + ow / 2, oy + oh - 4.0, head, 6.9, P['surf'] if hot else P['ink'], 'bold')
    t(ax, x + ow / 2, oy + oh - 9.6, body, 6.8, P['ink2'], va='top')
    arrow(ax, (x + ow / 2, sy - 0.4), (x + ow / 2, oy + oh + 0.4), P['soft'], 0.9)

gy, gh = b2y + 3.0, 17.0
gw = (IW - 3.0) / 2
SIG = [('Staleness signal',
        'added where the last-confirmed\ndate on a cited document is old'),
       ('Access caveat',
        'added where the role may not reach\nthe system behind a cited document')]
for i, (h, b) in enumerate(SIG):
    x = IX + i * (gw + 3.0)
    box(ax, x, gy, gw, gh, P['mid'], P['mid'], 0.9, r=1.0)
    t(ax, x + 3.0, gy + gh - 4.0, h, 7.2, P['surf'], 'bold', ha='left')
    t(ax, x + 3.0, gy + gh - 7.4, b, 6.7, P['pale'], ha='left', va='top')
t(ax, IX + IW / 2, gy + gh + 2.8,
  'attached to an answer from document metadata — never inferred by the model',
  6.7, P['soft'], style='italic')

# ---- band 3
b3y, b3h = 8.0, 32.0
box(ax, BX, b3y, BW, b3h, P['pale'], P['line'], 1.0)
t(ax, IX, b3y + b3h - 3.4, 'LAYER 3   KNOWLEDGE BASE', 7.0, P['mid'], 'bold', ha='left')
DOCS = [('Formal policies and\nprocess guides', 'what the organization states'),
        ('A smaller set recording\nwhat colleagues do',
         'cited more often than its size suggests')]
dw = (IW - 3.0) / 2
for i, (h, b) in enumerate(DOCS):
    x = IX + i * (dw + 3.0)
    box(ax, x, b3y + 11.0, dw, 13.5, P['surf'], P['soft'], 1.1, r=1.0)
    t(ax, x + dw / 2, b3y + 19.5, h, 7.2, P['ink'], 'bold')
    t(ax, x + dw / 2, b3y + 13.8, b, 6.6, P['ink2'], style='italic')
t(ax, IX + IW / 2, b3y + 5.6,
  'Each document carries a last-confirmed date, a role entitlement and a topic.\n'
  'Some topics are uncovered, some dates are old, and in one topic two documents disagree.',
  6.8, P['ink2'])

# ---- flow arrows between the bands
arrow(ax, (BX + 26.0, b1y - 0.8), (BX + 26.0, b2y + b2h + 0.8), P['ink2'], 1.2)
t(ax, BX + 28.5, (b1y + b2y + b2h) / 2, 'question', 6.8, P['ink2'], ha='left')
arrow(ax, (BX + 26.0, b2y - 0.8), (BX + 26.0, b3y + b3h + 0.8), P['ink2'], 1.2)
arrow(ax, (BX + 96.0, b3y + b3h + 0.8), (BX + 96.0, b2y - 0.8), P['mid'], 1.2)
arrow(ax, (BX + 96.0, b2y + b2h + 0.8), (BX + 96.0, b1y - 0.8), P['mid'], 1.2)
t(ax, BX + 93.5, (b1y + b2y + b2h) / 2, 'response', 6.8, P['mid'], ha='right')

# ---- recorded column
box(ax, RCX, b2y, RCW, b2h, P['accent_pale'], P['accent'], 1.0)
t(ax, RCX + RCW / 2, b2y + b2h - 5.0, 'RECORDED ON\nEVERY RESPONSE', 6.9, P['accent'],
  'bold')
RECS = ['response mode', 'gap type:\ndoc_gap or\nhuman_routing', 'staleness shown',
        'access note shown']
for i, r in enumerate(RECS):
    box(ax, RCX + 2.5, b2y + b2h - 23.0 - i * 12.0, RCW - 5.0, 10.0, P['surf'],
        P['accent'], 0.8, r=1.0)
    t(ax, RCX + RCW / 2, b2y + b2h - 18.0 - i * 12.0, r, 6.5, P['ink2'])
arrow(ax, (BX + BW + 0.8, b2y + b2h / 2), (RCX - 0.8, b2y + b2h / 2), P['accent'], 1.1)
t(ax, RCX + RCW / 2, b2y - 3.0,
  'which is what makes reported\nexperience comparable with\nrecorded behavior',
  6.5, P['accent'], va='top', style='italic')

save(fig, 'fig_architecture')
print('done')


# ============================ compact DSRM strip for the slide deck (SU colours)
SU = dict(strong='#002F5F', mid='#33587F', soft='#9BB2CE', pale='#EEF9FA',
          accent='#EB7125', ink='#1A1A1A', ink2='#4B4B4B', line='#DCE4EE',
          surf='#FFFFFF')
P.update(SU)
W, H = 180, 52
fig, ax = canvas(W, H)
STEPS = [('1', 'Problem\nidentification', 'Ch. 1–2'),
         ('2', 'Define the\nobjectives', '§3.1, §4.6'),
         ('3', 'Design and\ndevelopment', '§4.1–4.4'),
         ('4', 'Demonstration', '§4.5'),
         ('5', 'Evaluation', '§4.5'),
         ('6', 'Communication', 'Ch. 5')]
gap = 3.0
bw = (W - gap * 5) / 6
by, bh = 14.0, 26.0
for i, (num, name, ref) in enumerate(STEPS):
    x = i * (bw + gap)
    on = i in (2, 4)
    box(ax, x, by, bw, bh, P['strong'] if on else P['pale'],
        P['strong'] if on else P['soft'], 1.2, r=1.4)
    t(ax, x + bw / 2, by + bh - 5.0, num, 11, P['surf'] if on else P['mid'], 'bold')
    t(ax, x + bw / 2, by + bh / 2 - 1.5, name, 8.6,
      P['surf'] if on else P['strong'], 'bold')
    t(ax, x + bw / 2, by + 3.4, ref, 7.6, P['soft'] if on else P['mid'], 'bold')
    if i < 5:
        arrow(ax, (x + bw + 0.4, by + bh / 2), (x + bw + gap - 0.4, by + bh / 2),
              P['ink2'], 1.3)
t(ax, 0, H - 4.0, 'Entry point: problem-centred initiation', 8.6, P['accent'],
  'bold', ha='left')
arrow(ax, (bw / 2, H - 8.0), (bw / 2, by + bh + 0.5), P['accent'], 1.5)
ax.plot([bw * 4.5 + gap * 4, bw * 4.5 + gap * 4], [by - 1.0, by - 6.0],
        color=P['accent'], lw=1.4, zorder=3)
ax.plot([bw * 2.5 + gap * 2, bw * 4.5 + gap * 4], [by - 6.0, by - 6.0],
        color=P['accent'], lw=1.4, zorder=3)
arrow(ax, (bw * 2.5 + gap * 2, by - 6.0), (bw * 2.5 + gap * 2, by - 1.0),
      P['accent'], 1.4)
t(ax, bw * 3.5 + gap * 3, by - 10.0, 'two revision cycles, one during data collection',
  8.0, P['accent'])
fig.savefig(f'{OUT}/su/fig_dsrm_strip_su.png', dpi=300, bbox_inches='tight',
            pad_inches=0.05)
plt.close(fig)
print('wrote fig_dsrm_strip_su')
