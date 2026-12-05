// news-image-20261205 — entry program (resubmit).
//
// The newspaper artwork (entry.png, 1024x1024) is produced at build time by
// a deterministic script and shipped inside this repository. This program
// does exactly one thing: it places a byte-for-byte identical copy of that
// artwork at /output/entry.png, the location the harness grades.
//
// The program is intentionally tiny and uses only the Node standard library.
// It never reaches the network, it never writes any other file, and it
// refuses to claim success unless it has proven the copy is correct. That
// proof has three parts, checked in order:
//   1. the shipped artwork exists next to this file;
//   2. the shipped artwork begins with the eight PNG magic bytes;
//   3. the file written to /output is the same length and byte-identical.
// Any failure stops the run immediately with a clear error message instead
// of a bare filesystem error, so a bad run is obvious rather than silent.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The first eight bytes of every PNG file. If the shipped file does not
// start with these, it is not a PNG and we must not ship it.
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

// Where the artwork lives in this repository, and where the harness
// expects the finished entry. MAKEFUN_OUTPUT_DIR lets a local run point
// the output somewhere harmless (for example ./out) instead of /output.
const repoRoot = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(repoRoot, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const destPath = join(outDir, "entry.png");

// Stop the run with a clear, prefixed error. Every failure in this
// program goes through here so the cause is never a bare ENOENT.
function die(reason: string): never {
  throw new Error(`entry program: ${reason}`);
}

// Step 1: the shipped artwork has to be there. Fail fast with a readable
// message rather than letting the copy call throw a bare ENOENT.
if (!existsSync(sourcePath)) {
  die(`shipped artwork not found: ${sourcePath}`);
}

// Step 2: make sure the output directory exists, then copy the artwork.
mkdirSync(outDir, { recursive: true });
copyFileSync(sourcePath, destPath);

// Step 3: read both files back and prove the copy is a whole, identical
// PNG. First the magic bytes, then the length, then a full byte compare.
// Reading the copy back (instead of trusting the copy call) also catches
// a partial or truncated write, which a length check alone would miss
// if the truncation happened to keep the same byte count.
const sourceBytes = readFileSync(sourcePath);
if (!sourceBytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
  die("shipped artwork is not a PNG file (bad magic bytes)");
}
const destBytes = readFileSync(destPath);
if (destBytes.length !== sourceBytes.length) {
  die(`copied file is ${destBytes.length} bytes, expected ${sourceBytes.length}`);
}
if (!sourceBytes.equals(destBytes)) {
  die("copied file differs from the shipped artwork");
}

// All three checks passed. Report the sizes so the run's output can be
// eyeballed at a glance; identical numbers on every run mean the entry
// is deterministic.
console.log(
  `wrote ${destPath} (${destBytes.length} bytes, source ${sourceBytes.length} bytes)`,
);
