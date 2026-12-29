#!/bin/sh
# Log redaction filter: replace values of a literal `token=` key with `***`.
# stdin -> stdout, POSIX awk only, no arguments, no files, no network,
# exit 0 on the normal path (empty input, no match, or replacement).
awk '
{
    out = ""
    line = $0
    while (match(line, /(^|[[:space:]])token=[^[:space:]]+/)) {
        seg = substr(line, RSTART, RLENGTH)
        tokpos = index(seg, "token=")
        prefix = substr(seg, 1, tokpos - 1)
        out = out substr(line, 1, RSTART - 1) prefix "token=***"
        line = substr(line, RSTART + RLENGTH)
    }
    print out line
}
'
