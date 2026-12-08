import sys
p=sys.argv[1]; s=open(p,newline='').read(); NL="\r\n" if "\r\n" in s else "\n"
def L(*lines): return NL.join(lines)
reps=[
 (L("\tprivate rippleDeleteCommand: RippleDeleteTimeRangeCommand;",""),
  L("\tprivate rippleDeleteCommand: RippleDeleteTimeRangeCommand;","\tprivate deleteDuration: number;","")),
 (L("\t\tthis.rippleDeleteCommand = new RippleDeleteTimeRangeCommand("),
  L("\t\tthis.deleteDuration = Math.max(0, endWord.end - startWord.start);","\t\tthis.rippleDeleteCommand = new RippleDeleteTimeRangeCommand(")),
 (L("\t\t// Update transcript state","\t\tconst newWords = [...this.previousWords];","\t\tnewWords.splice(this.startIndex, this.endIndex - this.startIndex + 1);",""),
  L("\t\t// Update transcript state: drop the deleted words, then shift every later",
    "\t\t// word left by the rippled duration so word times keep matching the timeline.",
    "\t\tconst newWords = [...this.previousWords];",
    "\t\tnewWords.splice(this.startIndex, this.endIndex - this.startIndex + 1);",
    "\t\tfor (let i = this.startIndex; i < newWords.length; i++) {",
    "\t\t\tconst w = newWords[i];",
    "\t\t\tnewWords[i] = {",
    "\t\t\t\t...w,",
    "\t\t\t\tstart: Math.max(0, w.start - this.deleteDuration),",
    "\t\t\t\tend: Math.max(0, w.end - this.deleteDuration),",
    "\t\t\t};",
    "\t\t}","")),
]
for a,b in reps:
    assert s.count(a)==1, a; s=s.replace(a,b)
open(p,"w",newline='').write(s); print("patched", "CRLF" if NL=="\r\n" else "LF")
