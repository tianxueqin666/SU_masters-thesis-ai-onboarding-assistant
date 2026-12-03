# Figures

| File | What it generates | Runs standalone |
|---|---|---|
| `archfig.py` | The layered architecture figure | Yes |
| `newfigs.py` | The DSRM process figure and the architecture figure | Yes |
| `fig_architecture.png` | Output of the above, used in the thesis and in the top-level README | — |

Both scripts need only `matplotlib`; all numbers they draw are inlined and aggregate.

## One script is withheld

The script that generates the five results figures — the C1/C2 dumbbell, the decision breakdown, the response modes, the classifier comparison and the staleness reach — reads a participant-level CSV. Four of its five figures depend on that file row by row.

That data is not published (see [`../data/README.md`](../data/README.md)), so the script could not be run by anyone who cloned this repository, and shipping it would only advertise a file that is deliberately absent. The figures themselves are in the thesis PDF, and the numbers behind them are in [`../data/aggregate-results.csv`](../data/aggregate-results.csv).
