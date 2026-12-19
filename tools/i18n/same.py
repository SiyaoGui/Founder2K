"""List text that appears identically on the English page and on the Danish or Chinese page of the same route.
Such text is either a proper name or a string that was never translated."""
import json, re, sys, collections

CJK = re.compile(r"[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]")
paths = sys.argv[1:] or ["/tmp/audit-out.json", "/tmp/audit-in.json"]
same = {"da": collections.defaultdict(set), "zh": collections.defaultdict(set)}
for p in paths:
    r = json.load(open(p))
    en = r["langs"]["en"]["routes"]
    for lang in ("da", "zh"):
        for route, v in r["langs"][lang]["routes"].items():
            e = en.get(route, {})
            if "all" not in v or "all" not in e:
                continue
            common = set(v["all"]) & set(e["all"])
            for t in common:
                if CJK.search(t):
                    continue
                if not re.search(r"[A-Za-z]{3,}", t):
                    continue
                same[lang][t].add(route)
for lang in ("da", "zh"):
    print(f"== {lang}: {len(same[lang])} strings identical to English")
    for t, rs in sorted(same[lang].items(), key=lambda x: (-len(x[1]), x[0])):
        print(f"{len(rs):3d}  {t[:140]!r}")
