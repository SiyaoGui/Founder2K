# Site translations (Danish, English, Chinese)

The app source is written in Chinese. Visitors see it in Danish, English or Chinese: a small layer in
`app/i18n/runtime.ts` swaps every text node, visible attribute, page title and dialog message for the
visitor's language before the page is painted. The dictionaries are static files in `public/i18n/{da,en,zh}.json`.

Language choice: `?lang=da|en|zh` in the address, then the visitor's saved choice, then the browser
language, then English. The switch in each header saves the choice and reloads the page.

## When you change text in the app

Any new or changed Chinese text needs a translation, or Danish and English visitors will see Chinese.

```bash
# 1. unpack the app source next to the tooling
mkdir site && tar xzf ../../deploy/founder2k-app-src.tgz -C site && (cd site && npm ci)
# 2. list the strings that have no translation yet
node extract.cjs site strings.json && F2K_SITE=site python3 registry.py && python3 batch.py
# 3. add them to a new file in tx/ (one line each: id <TAB> English <TAB> Danish [<TAB> Chinese override])
# 4. write the dictionaries and the cache-busting version into the app source
F2K_SITE=site python3 build_dict.py
# 5. check every page in every language (needs a running local server and Playwright)
node check.cjs http://127.0.0.1:8790 /tmp/audit.json && python3 same.py /tmp/audit.json
```

Line formats in `tx/*.tsv`:

- `id<TAB>English<TAB>Danish[<TAB>Chinese]` translates one source string; the id comes from `batch.py`.
- `=source<TAB>English<TAB>Danish<TAB>Chinese` translates a literal (used for English text in the source).
- `~source with {0}<TAB>...` is the same for text built from pieces.
- `=` in a column keeps the source text, `∅` makes it empty.

Writing rules used so far: British English, Danish number format (27.500 kr.), no dashes as punctuation,
plain wording. Official names of programmes, funds and organisations stay in their own language.
