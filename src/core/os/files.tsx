import type { ReactNode } from "react";
import { Callout, Code, Compare, Deep, Exercise, Flow, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// OS-7: files, crash consistency, I/O and event loops. C programs were compiled with
// `clang -Wall -O0` and run on macOS (Apple M4, APFS on the internal SSD). Linux-only
// output is either from an Alpine container on Docker Desktop's Linux VM (marked "real,
// Linux container") or a labelled sample. Timings differ per machine.

/** Interview answer in the four layers the roadmap asks for. */
function Four({ d, m, t, r }: { d: ReactNode; m: ReactNode; t: ReactNode; r: ReactNode }) {
  return (
    <>
      <p><strong>Definition.</strong> {d}</p>
      <p><strong>Mechanism.</strong> {m}</p>
      <p><strong>Trade-off.</strong> {t}</p>
      <p><strong>Real system.</strong> {r}</p>
    </>
  );
}

/* ================================================================== */
/* Lesson 1: files, inodes and crash consistency                       */
/* ================================================================== */

const NOTES_C = String.raw`#include <fcntl.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

int main(void) {
    const char *path = "notes.txt";              /* Asha's /home/asha/notes.txt */

    int fd = open(path, O_WRONLY | O_CREAT | O_TRUNC, 0644);
    printf("open  -> fd %d\n", fd);              /* 0,1,2 are taken: stdin, stdout, stderr */

    const char *line = "buy milk\n";
    ssize_t n = write(fd, line, strlen(line));   /* copies into the kernel's page cache */
    printf("write -> %zd bytes\n", n);

    int r = fsync(fd);                           /* push this file's dirty data to the disk */
    printf("fsync -> %d\n", r);
    close(fd);

    char buf[32] = {0};
    fd = open(path, O_RDONLY);
    lseek(fd, 4, SEEK_SET);                      /* move the file offset to byte 4 */
    n = read(fd, buf, sizeof buf - 1);
    printf("read from offset 4 -> %zd bytes: %s", n, buf);
    printf("offset now %lld\n", (long long)lseek(fd, 0, SEEK_CUR));
    close(fd);

    /* Safe save: write a temp file, fsync it, rename it over the old name, fsync the directory. */
    fd = open("notes.txt.tmp", O_WRONLY | O_CREAT | O_TRUNC, 0644);
    write(fd, "buy milk\ncall Ravi\n", 19);
    fsync(fd);                                   /* 1. the new bytes are on disk */
    close(fd);
    printf("rename -> %d\n", rename("notes.txt.tmp", path));   /* 2. swap the name */
    int dir = open(".", O_RDONLY);               /* 3. the directory holds the name... */
    printf("fsync(dir) -> %d\n", fsync(dir));    /*    ...so make the rename itself durable */
    close(dir);
    return 0;
}`;

const NOTES_OUT = `open  -> fd 3
write -> 9 bytes
fsync -> 0
read from offset 4 -> 5 bytes: milk
offset now 9
rename -> 0
fsync(dir) -> 0
$ cat notes.txt
buy milk
call Ravi`;

const FDSHARE_C = String.raw`#include <fcntl.h>
#include <stdio.h>
#include <sys/stat.h>
#include <unistd.h>

static void show(const char *who, int fd) {
    char buf[5] = {0};
    struct stat st;
    read(fd, buf, 4);
    fstat(fd, &st);
    printf("%-14s fd %d read \"%s\"  inode %llu\n", who, fd, buf, (unsigned long long)st.st_ino);
}

int main(void) {
    int a = open("notes.txt", O_RDONLY);   /* new open-file entry, offset 0 */
    int b = open("notes.txt", O_RDONLY);   /* ANOTHER open-file entry, its own offset */
    int c = dup(a);                        /* new fd, SAME open-file entry as a */
    show("open #1", a);
    show("open #2", b);
    show("dup(open #1)", c);
    return 0;
}`;

const FDSHARE_OUT = `open #1        fd 3 read "buy "  inode 61843048
open #2        fd 4 read "buy "  inode 61843048
dup(open #1)   fd 5 read "milk"  inode 61843048`;

const PROCFD = `$ cd /home/asha && exec 3< notes.txt     # keep notes.txt open on fd 3
$ ls -l /proc/self/fd > out.txt; cat out.txt`;

const PROCFD_OUT = `total 0
lrwx------    1 root     root            64 Nov 28 08:31 0 -> /dev/null
l-wx------    1 root     root            64 Nov 28 08:31 1 -> /home/asha/out.txt
l-wx------    1 root     root            64 Nov 28 08:31 2 -> pipe:[7865932]
lr-x------    1 root     root            64 Nov 28 08:31 3 -> /home/asha/notes.txt
lr-x------    1 root     root            64 Nov 28 08:31 4`;

const STAT_OUT = `$ stat notes.txt
  File: notes.txt
  Size: 9         	Blocks: 8          IO Block: 4096   regular file
Device: 42h/66d	Inode: 114557      Links: 1
Access: (0644/-rw-r--r--)  Uid: (    0/    root)   Gid: (    0/    root)
Access: 2026-11-28 08:31:28.697418002 +0000
Modify: 2026-11-28 08:31:28.697418002 +0000
Change: 2026-11-28 08:31:28.697418002 +0000`;

const LINKS_SH = `ln notes.txt backup.txt          # hard link: a second name for the SAME inode
ln -s notes.txt shortcut.txt     # soft link: a new inode that stores the path "notes.txt"
ls -lin
echo "--- delete the original name"
rm notes.txt
cat backup.txt                   # still works: the inode still has 1 name
cat shortcut.txt                 # broken: the path it stores no longer exists
ls -lin`;

const LINKS_OUT = `total 16
61843388 -rw-r--r--@ 2 501  0  9 Nov 28 13:41 backup.txt
61843388 -rw-r--r--@ 2 501  0  9 Nov 28 13:41 notes.txt
61843392 lrwxr-xr-x@ 1 501  0  9 Nov 28 13:41 shortcut.txt -> notes.txt
--- delete the original name
buy milk
cat: shortcut.txt: No such file or directory
total 8
61843388 -rw-r--r--@ 1 501  0  9 Nov 28 13:41 backup.txt
61843392 lrwxr-xr-x@ 1 501  0  9 Nov 28 13:41 shortcut.txt -> notes.txt`;

const APPENDLOG_C = String.raw`#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

/* usage: ./appendlog none|each|every100|full|full100 COUNT
   Appends COUNT 64-byte records to log.txt and reports records per second. */
int main(int argc, char **argv) {
    const char *mode = argc > 1 ? argv[1] : "none";
    int count = argc > 2 ? atoi(argv[2]) : 100000;
    int fd = open("log.txt", O_WRONLY | O_CREAT | O_TRUNC | O_APPEND, 0644);

    struct timespec t0, t1;
    clock_gettime(CLOCK_MONOTONIC, &t0);
    char rec[65];
    for (int i = 1; i <= count; i++) {
        snprintf(rec, sizeof rec, "record %06d %-49s\n", i, "seat booked");   /* 64 bytes */
        write(fd, rec, 64);
        if (strcmp(mode, "each") == 0) fsync(fd);
        else if (strcmp(mode, "every100") == 0 && i % 100 == 0) fsync(fd);
#ifdef F_FULLFSYNC
        else if (strcmp(mode, "full") == 0) fcntl(fd, F_FULLFSYNC);   /* macOS: also flush the drive's cache */
        else if (strcmp(mode, "full100") == 0 && i % 100 == 0) fcntl(fd, F_FULLFSYNC);
#endif
    }
    clock_gettime(CLOCK_MONOTONIC, &t1);
    double s = (t1.tv_sec - t0.tv_sec) + (t1.tv_nsec - t0.tv_nsec) / 1e9;
    printf("%-9s %7d records  %7.3f s  %10.0f records/s\n", mode, count, s, count / s);
    close(fd);
    return 0;
}`;

const APPENDLOG_RUN = `$ ./appendlog none 100000 && ./appendlog every100 100000 && ./appendlog each 100000
$ ./appendlog full 1000 && ./appendlog full100 100000`;

const APPENDLOG_OUT = `none       100000 records    0.170 s      587189 records/s
every100   100000 records    0.270 s      370272 records/s
each       100000 records    2.079 s       48095 records/s
full         1000 records    4.187 s         239 records/s
full100    100000 records    5.070 s       19724 records/s`;

const KILLTEST_SH = `./appendlog none 100000000 &      # append forever, never fsync
sleep 1
kill -9 $!                        # SIGKILL: the process dies instantly, no cleanup
wait $! 2>/dev/null
wc -l < log.txt                   # records that reached the page cache
tail -n 1 log.txt                 # the last one is complete
echo "bytes % 64 = $(( $(stat -f %z log.txt) % 64 ))"`;

const KILLTEST_OUT = `  305074
record 305074 seat booked
bytes % 64 = 0`;

const SHELL_C = String.raw`#include <fcntl.h>
#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

/* ls asha > out.txt */
static void redirect(void) {
    if (fork() == 0) {                                   /* child */
        int fd = open("out.txt", O_WRONLY | O_CREAT | O_TRUNC, 0644);
        dup2(fd, 1);                                     /* fd 1 (stdout) now points at out.txt */
        close(fd);                                       /* fd 1 keeps the file open */
        execlp("ls", "ls", "asha", (char *)NULL);        /* ls writes to fd 1, unaware */
        _exit(127);
    }
    wait(NULL);
}

/* ls asha | wc -l */
static void pipeline(void) {
    int p[2];
    pipe(p);                                             /* p[0] = read end, p[1] = write end */
    if (fork() == 0) {                                   /* left side: ls */
        dup2(p[1], 1);                                   /* stdout -> pipe */
        close(p[0]); close(p[1]);
        execlp("ls", "ls", "asha", (char *)NULL);
        _exit(127);
    }
    if (fork() == 0) {                                   /* right side: wc -l */
        dup2(p[0], 0);                                   /* stdin <- pipe */
        close(p[0]); close(p[1]);
        execlp("wc", "wc", "-l", (char *)NULL);
        _exit(127);
    }
    close(p[0]); close(p[1]);                            /* parent MUST close both, or wc never sees EOF */
    wait(NULL); wait(NULL);
}

int main(void) {
    redirect();
    printf("out.txt now holds:\n");
    fflush(stdout);
    if (fork() == 0) { execlp("cat", "cat", "out.txt", (char *)NULL); _exit(127); }
    wait(NULL);
    printf("ls asha | wc -l prints:\n");
    fflush(stdout);
    pipeline();
    return 0;
}`;

const SHELL_OUT = `out.txt now holds:
notes.txt
todo.txt
trip.txt
ls asha | wc -l prints:
       3`;

// Path resolution of open("/home/asha/notes.txt") on a simple vsfs-style disk.
const PATH_HEAD = ["read #", "disk block read", "what the kernel learns"];
const PATH_ROWS: ReactNode[][] = [
  [1, "inode 2 (the root /, fixed number)", "root is a directory; its entries live in data block 40"],
  [2, "data block 40 (root's entries)", "\"home\" → inode 11"],
  [3, "inode 11 (/home)", "a directory; entries in block 52; asha may search it (x bit)"],
  [4, "data block 52 (/home's entries)", "\"asha\" → inode 23"],
  [5, "inode 23 (/home/asha)", "a directory; entries in block 63"],
  [6, "data block 63 (/home/asha's entries)", "\"notes.txt\" → inode 57"],
  [7, "inode 57 (notes.txt)", "regular file, 9 bytes, owner asha, mode 0644, data in block 88"],
];

function FilesBody() {
  return (
    <>
      <Scenario
        title="Asha saves a note, and the power goes out"
        cast={[
          ["/home/asha/notes.txt", "Asha's notes file: one line, \"buy milk\" (9 bytes)"],
          ["notes (the process)", "Asha's note-taking app: calls open, write, fsync, close"],
          ["fd 3", "the small number open() hands back; the app's handle to the file"],
          ["inode 57", "the file's on-disk record: size, owner, permissions, where its blocks are"],
          ["page cache", "the kernel's RAM copy of file blocks; write() lands here first"],
          ["journal", "a small log area on disk the file system writes to before changing anything"],
        ]}
      >
        <p>
          Asha types "buy milk" and taps Save. Her app calls <code>open("/home/asha/notes.txt")</code>, <code>write()</code>s 9 bytes
          and calls <code>fsync()</code>. This lesson follows that one save all the way down: which number the kernel hands back, which
          tables it fills in, which disk blocks it reads to find the file, where the 9 bytes sit when <code>write()</code> returns, and
          what survives if the laptop dies a moment later. Same file, same names, start to finish.
        </p>
      </Scenario>

      <h2>The file API: open, read, write, lseek, fsync, rename</h2>
      <p>
        To the OS, a <strong>file</strong> is a named array of bytes; it doesn't care what the bytes mean. A <strong>directory</strong>{" "}
        is a special file that maps names to files. Everything you do with files goes through a handful of system calls:
      </p>
      <Table
        head={["Call", "What it does", "In Asha's save"]}
        rows={[
          [<code>open(path, flags, mode)</code>, "find (or create) the file, check permissions, return a file descriptor", <>returns <code>3</code></>],
          [<code>write(fd, buf, n)</code>, "copy n bytes from your buffer into the file at the current offset; advance the offset", "9 bytes into the page cache"],
          [<code>read(fd, buf, n)</code>, "copy up to n bytes from the current offset; returns 0 at end of file", "reads \"milk\\n\" from offset 4"],
          [<code>lseek(fd, off, whence)</code>, "move the offset without any I/O (SEEK_SET, SEEK_CUR, SEEK_END)", "jump to byte 4"],
          [<code>fsync(fd)</code>, "block until this file's dirty data and metadata are on the storage device", "make the save survive a power cut"],
          [<code>close(fd)</code>, "release the descriptor (does NOT fsync)", ""],
          [<code>rename(old, new)</code>, "atomically replace new with old (same file system)", "safe way to overwrite the whole note"],
          [<><code>unlink(path)</code>, <code>link</code>, <code>symlink</code></>, "remove a name, add a hard link, add a soft link", "later in this lesson"],
        ]}
      />
      <Code id="notes" file="notes.c" code={NOTES_C} hl="9,13,16,22" output={NOTES_OUT}
        note="Real run on macOS. open returned 3 because 0, 1 and 2 were already open (stdin, stdout, stderr): open always returns the lowest free number." />
      <Callout kind="tip" title="The safe-save pattern (lines 28-36)">
        <p>
          To overwrite a whole file safely: write the new version to a temp file, <code>fsync</code> it, then <code>rename</code> it over
          the old name. Any reader (or a crash) sees either the complete old note or the complete new one, never half of each.
        </p>
        <p>
          The last step is easy to forget. A file's <em>name</em> lives in its directory (you will see this in the inode section below),
          and <code>rename</code> only changed the directory. <code>fsync</code> on the file doesn't save the directory. So open the
          directory itself (<code>open(".")</code>, line 34) and <code>fsync</code> it (line 35); only then is the rename durable.
          Editors, Git and config tools all follow these four steps.
        </p>
      </Callout>

      <h2>File descriptors: three tables, not one</h2>
      <p>
        You met fds in <a href="#/os/fork-exec">fork, exec, wait and the shell</a>: a forked child gets a copy of the fd table,
        yet parent and child share one offset. Here is the full picture that explains it. A <strong>file descriptor</strong> (fd)
        is an index into a per-process table. The entry points at a shared, system-wide{" "}
        <strong>open-file table</strong> entry, which holds the <em>current offset</em> and the open flags; that entry points at the
        file's <strong>inode</strong> (in memory, often called a v-node), which is the file itself. The three levels explain who shares an
        offset and who doesn't:
      </p>
      <Flow
        caption={<>What <code>fdshare.c</code> builds: two separate <code>open</code>s of notes.txt get separate offsets; <code>dup</code> (and <code>fork</code>) share one entry and therefore one offset. All three end at inode 57 (its number in our simplified disk; on the Mac, APFS printed 61843048 for this file).</>}
        chart={`flowchart LR
  subgraph P["notes process: fd table"]
    F0["0 stdin"]
    F1["1 stdout"]
    F2["2 stderr"]
    F3["3"]
    F4["4"]
    F5["5 = dup(3)"]
  end
  subgraph O["system open-file table"]
    E1["entry A<br/>offset 4 → 8, O_RDONLY"]
    E2["entry B<br/>offset 4, O_RDONLY"]
  end
  F3 --> E1
  F5 --> E1
  F4 --> E2
  E1 --> I["inode 57<br/>notes.txt, 9 bytes"]
  E2 --> I`}
      />
      <Code id="fdshare" file="fdshare.c" code={FDSHARE_C} output={FDSHARE_OUT}
        note="Real run. fd 3 and fd 4 each read 'buy ' from their own offset. fd 5 shares fd 3's open-file entry, whose offset was already 4, so it reads 'milk'. Same inode for all three." />
      <p>
        On Linux you can see a process's fd table in <code>/proc/&lt;pid&gt;/fd</code>, one symlink per descriptor (open the box below
        for a real listing).
      </p>
      <Deep title="See a real fd table in /proc (Linux)">
        <Code id="procfd" file="Terminal" code={PROCFD} output={PROCFD_OUT}
          note="Real, Linux container (Alpine). fd 4 is ls itself reading /proc/self/fd; it was closed again by the time ls tried to print its target. On macOS use lsof -p <pid> instead." />
      </Deep>
      <Callout kind="trap" title="Trap: fork shares the offset">
        <p>
          After <code>fork()</code>, parent and child have copies of the fd <em>table</em>, but both copies point to the same open-file
          entries. If both write to fd 3, their writes interleave at one shared offset instead of overwriting each other. That is
          exactly why a shell's children can all append to the same terminal or log file.
        </p>
      </Callout>

      <h2>The inode: everything about a file except its name</h2>
      <p>
        An <strong>inode</strong> (index node) is a fixed-size record on disk, one per file, identified by its <strong>inode number</strong>.
        It holds the file's <em>metadata</em>: type (regular, directory, symlink), permissions, owner, size, timestamps, the{" "}
        <strong>link count</strong> (how many names point to it) and the <strong>block pointers</strong> that say where the data is. It
        does <em>not</em> hold the file's name: names live in directories.
      </p>
      <Code id="stat" file="Terminal" code={`$ echo "buy milk" > /home/asha/notes.txt`} output={STAT_OUT}
        note="Real, Linux container. Size 9 bytes, but Blocks: 8 (512-byte units = one 4 KB block): space is allocated in whole blocks. Links: 1 name. Three timestamps: access, modify (data), change (inode)." />

      <h3>Block pointers and the maximum file size</h3>
      <p>
        A classic Unix inode (ext2/ext3) has 15 pointers: <strong>12 direct</strong> pointers to data blocks, then <strong>one single
        indirect</strong> (points to a block full of pointers), <strong>one double indirect</strong> (a block of pointers to pointer
        blocks) and <strong>one triple indirect</strong>. Small files need only the direct pointers; huge files pay a few extra reads.
      </p>
      <Flow
        caption={<>The multi-level index with 4 KB blocks and 4-byte pointers: each pointer block holds 4096 / 4 = 1024 pointers. Asha's 9-byte note uses only direct pointer 0 (block 88).</>}
        chart={`flowchart LR
  I["inode 57"] --> D["12 direct pointers<br/>blocks 0–11"]
  D --> DB["12 data blocks<br/>48 KB"]
  I --> S["single indirect"]
  S --> SP["1 pointer block<br/>1024 pointers"] --> SB["1024 data blocks<br/>4 MB"]
  I --> DD["double indirect"]
  DD --> DP["1024 pointer blocks<br/>of 1024 pointers"] --> DDB["1024² blocks<br/>4 GB"]
  I --> T["triple indirect"]
  T --> TP["1024³ blocks"] --> TB["4 TB"]`}
      />
      <Rows
        title="Max file size: 4 KB blocks, 4-byte block pointers (n = 4096 / 4 = 1024 pointers per block)"
        head={["part", "blocks reachable", "bytes"]}
        rows={[
          ["12 direct", "12", "12 × 4 KB = 48 KB (49,152 B)"],
          ["single indirect", "1024", "1024 × 4 KB = 4 MB (4,194,304 B)"],
          ["double indirect", "1024² = 1,048,576", "4 GB (4,294,967,296 B)"],
          ["triple indirect", "1024³ = 1,073,741,824", "4 TB (4,398,046,511,104 B)"],
          ["total", "1,074,791,436", "≈ 4 TB + 4 GB + 4 MB + 48 KB = 4,402,345,721,856 B"],
        ]}
        hl={[5]}
        note="Checked with a short Python script. Formula: (direct + n + n² + n³) × block size, where n = block size / pointer size."
      />
      <p>
        <strong>Which pointer finds byte 5,000,000?</strong> Block index = 5,000,000 / 4096 = 1220 (rounded down). Direct pointers cover
        blocks 0–11; single indirect covers 12–1035; double indirect starts at 1036. 1220 − 1036 = 184, so: double indirect → entry
        184 / 1024 = 0 of the first-level block → entry 184 of that second-level block → the data block.
      </p>
      <Rows
        title="Disk reads to fetch byte 5,000,000, once inode 57 is already in memory"
        head={["read", "block", "why"]}
        rows={[
          [1, "first-level pointer block (from the inode's double-indirect pointer)", "entry 0 says where the second-level block is"],
          [2, "second-level pointer block", "entry 184 says which data block holds the byte"],
          [3, "the data block", "the byte itself"],
        ]}
        note="So: 2 pointer-block reads plus 1 data read = 3 reads. A byte covered by a direct pointer needs only the data read, so the double-indirect path costs 2 extra reads (fewer if the pointer blocks are cached)."
      />
      <Deep title="Modern file systems use extents, and other limits">
        <p>
          ext4, XFS and APFS describe data with <strong>extents</strong> (start block, length) instead of one pointer per block: a
          contiguous 100 MB file is a single extent, not 25,600 pointers. The pointer tree above is still what OS exams and OSTEP's
          vsfs ask about. Real limits also come from other fields: ext3 with 4 KB blocks caps a file at 2 TB because the inode's block
          count (<code>i_blocks</code>, 32 bits of 512-byte sectors) runs out first, even though the pointers could reach about 4 TB.
          In an exam, give the pointer bound unless asked otherwise.
        </p>
      </Deep>
      <Exercise
        title="Work it out: max file size"
        hint={<>First find n = block size / pointer size. Then add direct + n + n² blocks.</>}
        solution={
          <>
            <p>n = 2048 / 4 = <strong>512</strong> pointers per block.</p>
            <Points>
              <li>10 direct: 10 × 2 KB = 20 KB</li>
              <li>single indirect: 512 × 2 KB = 1,024 KB (1 MB)</li>
              <li>double indirect: 512² = 262,144 blocks × 2 KB = 524,288 KB (512 MB)</li>
            </Points>
            <p>Total = 20 + 1,024 + 524,288 = <strong>525,332 KB</strong>, about 513 MB.</p>
          </>
        }
      >
        <p>
          A file system uses <strong>2 KB blocks</strong> and <strong>4-byte</strong> block pointers. Each inode has 10 direct pointers,
          1 single indirect and 1 double indirect (no triple). What is the largest file it can hold, in KB?
        </p>
      </Exercise>
      <Exercise
        title="Work it out: which pointer, how many reads"
        hint={<>Block index = byte / block size (round down). Then subtract each range in turn.</>}
        solution={
          <>
            <p>Block index = 3,000,000 / 2048 = 1464 (rounded down).</p>
            <p>Direct covers 0–9; single indirect covers 10–521 (512 blocks); double indirect starts at 522.</p>
            <p>1464 − 522 = 942. First-level entry = 942 / 512 = <strong>1</strong>; second-level entry = 942 mod 512 = <strong>430</strong>.</p>
            <p>
              Reads once the inode is in memory: first-level pointer block, second-level pointer block, data block ={" "}
              <strong>3 reads</strong> (2 pointer blocks + the data).
            </p>
          </>
        }
      >
        <p>
          Same file system as the previous exercise (2 KB blocks, 512 pointers per block, 10 direct). Which pointer finds byte{" "}
          <strong>3,000,000</strong>, which entries are used, and how many disk reads does it take once the inode is in memory?
        </p>
      </Exercise>

      <h2>Directories and path resolution</h2>
      <p>
        A <strong>directory</strong> is a file whose data is a list of <code>(name, inode number)</code> entries, plus <code>.</code>{" "}
        (itself) and <code>..</code> (its parent). To open <code>/home/asha/notes.txt</code> the kernel starts from the root
        directory's inode, whose number is fixed (2 on ext2/3/4), and walks one component at a time. Each step reads a directory's
        inode (for permissions and block pointers) and then its data (for the name).
      </p>
      <Stepper>
        {PATH_ROWS.map((_, i) => (
          <Step
            key={i}
            caption={
              i === 0 ? <><b>Start at the root.</b> Read inode 2. The kernel checks Asha may search <code>/</code> and learns where its entries live.</> :
              i === 1 ? <>Read root's data block and scan for <b>"home"</b>: inode 11.</> :
              i === 2 ? <>Read inode 11. It is a directory and Asha has execute (search) permission on it.</> :
              i === 3 ? <>Scan /home's entries for <b>"asha"</b>: inode 23.</> :
              i === 4 ? <>Read inode 23 for /home/asha.</> :
              i === 5 ? <>Scan its entries for <b>"notes.txt"</b>: inode 57.</> :
              <>Read inode 57, check read/write permission, create an open-file entry (offset 0) and put it in the lowest free fd slot: <b>fd 3</b>. 7 disk reads before a single byte of the note was read.</>
            }
          >
            <Rows head={PATH_HEAD} rows={PATH_ROWS.slice(0, i + 1)} hl={[i + 1]} />
          </Step>
        ))}
      </Stepper>
      <p>
        Real kernels cache these lookups in the <strong>dentry cache</strong> (name → inode) and the inode cache, so the second{" "}
        <code>open</code> of the same path costs no disk reads at all. Block numbers above are a simplified vsfs-style layout; the
        sequence of reads is what matters.
      </p>

      <h3>What open, read and write touch on disk</h3>
      <p>Following OSTEP's vsfs model (inode bitmap, data bitmap, inode table, data blocks), assuming nothing is cached:</p>
      <Table
        head={["Operation", "Disk I/Os", "Why"]}
        rows={[
          [<>open existing <code>/home/asha/notes.txt</code></>, "7 reads", "inode + data for /, home, asha, then notes.txt's inode (the stepper above)"],
          [<code>read()</code>, "read inode 57, read block 88, write inode 57", "inode for the pointer, the data, then the access time (atime) update; relatime/noatime mounts skip most of those writes"],
          [<>append one new block with <code>write()</code></>, "5: read + write data bitmap, read + write inode, write the data block", "find a free block, mark it used, point the inode at it and update the size, write the data"],
          [<>create a new file <code>todo.txt</code> in asha</>, "11 (12 if the new inode is read first)", "path walk, read + write inode bitmap, write asha's directory data, write the new inode, write asha's inode (size, mtime): every step is listed below"],
        ]}
      />
      <Rows
        title="Creating /home/asha/todo.txt, one disk I/O per row (nothing cached)"
        head={["#", "I/O", "why"]}
        rows={[
          [1, "read inode 2 (/)", "path walk starts at the root"],
          [2, "read block 40 (/'s entries)", "find \"home\" → inode 11"],
          [3, "read inode 11 (/home)", "permissions, where its entries live"],
          [4, "read block 52 (/home's entries)", "find \"asha\" → inode 23"],
          [5, "read inode 23 (/home/asha)", "Asha needs write permission here to add a name"],
          [6, "read block 63 (/home/asha's entries)", "check \"todo.txt\" doesn't exist yet; find room for an entry"],
          [7, "read the inode bitmap", "find a free inode number, say 58"],
          [8, "write the inode bitmap", "mark inode 58 as used"],
          [9, "write block 63", "add the entry \"todo.txt\" → 58"],
          [10, "write inode 58", "type file, size 0, owner asha, mode 0644"],
          [11, "write inode 23", "the directory's size and modification time changed"],
        ]}
        hl={[7, 8, 9, 10, 11]}
        note="Total 11. OSTEP's version also reads the new inode (58) before writing it, because inodes share a disk block with their neighbours and the kernel must read the block to change one inode in it: that makes 12."
      />

      <h2>Hard links and soft links</h2>
      <p>
        Because names live in directories and the file lives in an inode, a file can have several names. A <strong>hard link</strong> is
        another directory entry with the <em>same inode number</em>. A <strong>soft (symbolic) link</strong> is a separate small file
        (its own inode) whose content is a <em>path</em>; the kernel follows that path at open time.
      </p>
      <Code id="links" file="links.sh" code={LINKS_SH} output={LINKS_OUT}
        note="Real run on macOS (APFS); ls -lin shows inode numbers and numeric owner ids. The @ means the file has extended attributes. After rm, inode 61843388 still has one name, so the data lives on; the symlink still stores 'notes.txt', which no longer exists (a dangling link)." />
      <Flow
        caption={<>The directory after <code>ln</code> and <code>ln -s</code>. A file's data is freed only when its link count reaches 0 <em>and</em> no process still has it open.</>}
        chart={`flowchart LR
  subgraph DIR["directory /home/asha"]
    N1["notes.txt → 61843388"]
    N2["backup.txt → 61843388"]
    N3["shortcut.txt → 61843392"]
  end
  N1 --> IN["inode 61843388<br/>links = 2<br/>data: buy milk"]
  N2 --> IN
  N3 --> SL["inode 61843392<br/>type = symlink<br/>data: the path notes.txt"]
  SL -. "resolved by name at open()" .-> N1`}
      />
      <Table
        head={["", "Hard link", "Soft link"]}
        rows={[
          ["What it is", "another name for the same inode", "a small file containing a path"],
          ["Own inode?", "✗", "✓"],
          ["Survives deleting the original name", "✓", "✗ (dangling)"],
          ["Across file systems", "✗ (inode numbers are per file system)", "✓"],
          ["To a directory", "✗ (would allow loops)", "✓"],
          ["Changes link count", "✓ (+1)", "✗"],
        ]}
      />
      <Callout kind="trap" title="Trap: deleting a big log that is still open">
        <p>
          <code>rm</code> only removes a name (it calls <code>unlink</code>). If a server still has the 50 GB log open, the inode's link
          count is 0 but the data stays until the server closes the fd, and <code>df</code> still shows the disk full. Find such files
          with <code>lsof +L1</code>; fix by restarting the process or truncating via <code>/proc/&lt;pid&gt;/fd/N</code>.
        </p>
      </Callout>

      <h2>Crash consistency: why one append is three writes</h2>
      <p>
        Appending one block to notes.txt must update three places on disk: the <strong>data block</strong> (Db), the{" "}
        <strong>inode</strong> (new size, new pointer: I), and the <strong>data bitmap</strong> (block now in use: B). The disk writes one
        block at a time, and power can fail between any two. Each partial outcome:
      </p>
      <Table
        head={["Writes that reached disk", "Result after reboot"]}
        rows={[
          ["only Db", "fine for the file system (nothing points to it); the append is simply lost"],
          ["only I", "inode points at a block that holds garbage, and the bitmap says it's free: inconsistent"],
          ["only B", "space leak: block marked used, nobody points to it"],
          ["I + B", "metadata agrees, but the block holds old garbage: Asha reads junk"],
          ["I + Db", "inode and data fine, bitmap says free: the block may later be given to another file"],
          ["B + Db", "data written and marked used, but no inode points to it: leak"],
        ]}
      />
      <p>Two ways to cope:</p>
      <Points>
        <li>
          <strong>fsck</strong> (file-system check): after a crash, scan every inode, bitmap and directory and repair contradictions.
          Correct but slow: proportional to the size of the disk, which means hours on big disks, and it can't fix "I + B" (it can't tell
          the data is garbage).
        </li>
        <li>
          <strong>Journaling</strong> (write-ahead logging): before touching the real locations, write a description of the change to a
          journal. After a crash, replay the journal. Recovery time depends on the journal size, not the disk. ext4, XFS, NTFS and APFS
          (copy-on-write, a related idea) all avoid full scans this way.
        </li>
      </Points>
      <p>
        <strong>Data journaling</strong> writes Db, I and B into the journal, then to their homes: everything is atomic, but data is
        written twice. <strong>Metadata (ordered) journaling</strong>, ext4's default <code>data=ordered</code>, journals only I and B,
        and writes Db to its final place <em>first</em>. Step through Asha's append in ordered mode:
      </p>
      <Stepper>
        <Step caption={<><b>1. Data first.</b> Write Db ("call Ravi") to its final block 89 and wait. If we crash now, nothing points to block 89: harmless.</>}>
          <Rows head={["location", "Db", "I (inode 57)", "B (bitmap)", "journal"]} rows={[["on disk", "new", "old", "old", "—"]]} />
        </Step>
        <Step caption={<><b>2. Journal the metadata.</b> Write TxB (transaction begin) + new I + new B into the journal and wait. Crash now: the transaction has no end mark, so recovery ignores it.</>}>
          <Rows head={["location", "Db", "I (inode 57)", "B (bitmap)", "journal"]} rows={[["on disk", "new", "old", "old", "TxB, I, B"]]} />
        </Step>
        <Step caption={<><b>3. Commit.</b> After a cache flush, write TxE, a single 512-byte sector (the disk writes a sector atomically). From this moment the append is durable.</>}>
          <Rows head={["location", "Db", "I (inode 57)", "B (bitmap)", "journal"]} rows={[["on disk", "new", "old", "old", "TxB, I, B, TxE ✓"]]} hl={[1]} />
        </Step>
        <Step caption={<><b>4. Checkpoint.</b> Write I and B to their real locations, whenever convenient. Crash here: recovery replays the committed transaction (writing I and B again is harmless: redo is idempotent).</>}>
          <Rows head={["location", "Db", "I (inode 57)", "B (bitmap)", "journal"]} rows={[["on disk", "new", "new", "new", "TxB, I, B, TxE"]]} />
        </Step>
        <Step caption={<><b>5. Free.</b> Mark the transaction's journal space reusable. The journal is a circular buffer.</>}>
          <Rows head={["location", "Db", "I (inode 57)", "B (bitmap)", "journal"]} rows={[["on disk", "new", "new", "new", "(free)"]]} />
        </Step>
      </Stepper>
      <p>
        ext4 has a third mode, <strong>writeback</strong> (<code>data=writeback</code>). Like ordered mode it journals only I and B,
        but it does <em>not</em> wait for Db before committing. If the crash lands after the commit but before Db reached disk, the
        inode points at block 89 while block 89 still holds whatever an old, deleted file left there. Asha might open her note and see
        someone else's old data. It is the fastest mode and the file system stays consistent; only the file's contents can be wrong.
      </p>
      <Table
        head={["Journaling mode", "What goes into the journal", "After a crash", "Speed"]}
        rows={[
          [<>data (<code>data=journal</code>)</>, "Db, I and B", "file system and file contents both correct", "slowest: data written twice"],
          [<>ordered (<code>data=ordered</code>, ext4 default)</>, "I and B; Db written to its home first", "consistent; never points at garbage", "middle"],
          [<>writeback (<code>data=writeback</code>)</>, "I and B; Db whenever", "consistent, but a file may show stale old data", "fastest"],
        ]}
      />
      <h3>Other ways to survive a crash</h3>
      <p>
        Journaling is not the only answer. Three other designs show up in interviews, all aimed at the same six bad outcomes in the
        table above:
      </p>
      <Table
        head={["Approach", "Idea", "Recovery after a crash", "Used in"]}
        rows={[
          ["fsck only", "write in place, repair later", "scan the whole disk: slow, can't detect garbage data", "ext2, old FAT"],
          ["Journaling", "log the change, commit, then write in place", "replay committed transactions: fast", "ext3/ext4, XFS, NTFS"],
          ["Soft updates", "order the in-place writes carefully (Db before I, I before the directory entry) so the disk is always consistent except for leaked blocks", "mount at once; a background fsck reclaims leaks", "FreeBSD UFS/FFS"],
          ["Copy-on-write (CoW)", "never overwrite a live block: write new copies of Db, I and the blocks above them, then switch one root pointer atomically", "nothing to replay: the old root or the new root is valid", "APFS, btrfs, ZFS"],
          ["Log-structured (LFS)", "the whole disk is one append-only log; every change is written at the end", "read from the last checkpoint and roll forward", "F2FS (flash), the LFS research system"],
        ]}
      />
      <p>
        CoW also gives cheap <strong>snapshots</strong> (keep the old root pointer) and fits SSDs, which dislike overwriting in place.
        Its cost is fragmentation and extra metadata writes. Log-structured systems need a <strong>cleaner</strong> (garbage collector)
        to reclaim space from old, overwritten parts of the log.
      </p>
      <Callout kind="analogy" title="Analogy: the shop's day book">
        <p>
          Before moving stock between shelves, the shopkeeper writes "move 5 boxes from shelf A to B" in a notebook and signs it. If the
          lights go out mid-move, they read the last signed line and finish (or redo) it. An unsigned line is ignored. A database's WAL is
          the same notebook.
        </p>
      </Callout>

      <h2>write() returns before the data is on disk</h2>
      <p>
        <code>write()</code> copies Asha's 9 bytes into the <strong>page cache</strong> (kernel memory holding file pages), marks the page{" "}
        <em>dirty</em> and returns. Kernel flusher threads write dirty pages back later: on Linux, pages older than{" "}
        <code>vm.dirty_expire_centisecs</code> (3000 = 30 s on the VM used here) or when dirty memory passes{" "}
        <code>vm.dirty_background_ratio</code> (10%). <code>fsync(fd)</code> forces this file's dirty pages and its metadata to the
        device, asks the device to flush its own write cache, and waits.
      </p>
      <Flow
        caption={<>Asha's save, with and without fsync. The app only knows the data is safe when fsync returns.</>}
        chart={`sequenceDiagram
  participant App as notes app
  participant K as kernel page cache
  participant D as SSD
  App->>K: write(fd 3, buy milk, 9 bytes)
  K-->>App: returns 9 (page now dirty, in RAM only)
  Note over K,D: power cut here loses the note
  App->>K: fsync(3)
  K->>D: write dirty page and inode, then FLUSH device cache
  D-->>K: done (data on stable storage)
  K-->>App: fsync returns 0, now it is durable`}
      />

      <h3>The fsync family</h3>
      <p>
        <code>fsync</code> has relatives. They differ in two things: <em>what</em> they force to disk (the data only, or also the
        metadata like size and timestamps) and <em>when</em> (on one call, or on every write). Here <strong>metadata</strong> means the
        inode fields: size, block pointers, modification time.
      </p>
      <Table
        head={["Call or flag", "Guarantees when it returns", "Skips", "Cost"]}
        rows={[
          [<code>fsync(fd)</code>, "the file's data and all its metadata are on stable storage (Linux also flushes the drive's cache)", <>the <em>directory entry</em>: a new or renamed file also needs <code>fsync</code> on its directory</>, "highest per call"],
          [<code>fdatasync(fd)</code>, "the data, plus only the metadata needed to read it back (size, block pointers)", "pure timestamp updates such as mtime", "lower when you overwrite in place, because the inode often needn't be written"],
          [<><code>O_SYNC</code> flag on <code>open</code></>, <>every <code>write()</code> behaves like <code>write</code> + <code>fsync</code></>, "nothing, but you pay on every write", "every write waits for the disk"],
          [<><code>O_DSYNC</code> flag on <code>open</code></>, <>every <code>write()</code> behaves like <code>write</code> + <code>fdatasync</code></>, "timestamp-only metadata", "every write waits, a bit less"],
          [<><code>O_DIRECT</code> flag (Linux)</>, "the write skips the page cache and goes straight from your buffer to the device", <><strong>not a durability promise</strong>: the drive's own cache may still hold it, so databases add <code>fdatasync</code> or <code>O_DSYNC</code></>, "no page-cache copy, but buffers must be aligned (usually to 512 B or 4 KB)"],
        ]}
      />
      <p>
        Databases mix these: Postgres writes WAL and then calls <code>fdatasync</code> by default on Linux; InnoDB can open its data
        files with <code>O_DIRECT</code> because it keeps its own cache in RAM. And remember the safe-save code at the top of this
        lesson: after <code>rename</code>, it called <code>fsync</code> on the directory (lines 34–35), because no call on the file
        itself makes the new name durable.
      </p>

      <h3>The fsync experiment</h3>
      <p>
        Append 100,000 records of 64 bytes three ways: never fsync, fsync after every write, fsync every 100 writes. Then the same with
        macOS's stronger flush.
      </p>
      <Code id="append" file="appendlog.c" code={APPENDLOG_C} hl="20-25" />
      <Code id="appendrun" file="Terminal" code={APPENDLOG_RUN} output={APPENDLOG_OUT}
        note="Real runs on an Apple M4 MacBook (internal SSD, APFS). Numbers vary a little run to run (first run: 582k, 466k, 40k, 218 records/s)." />
      <Callout kind="warn" title="macOS fsync is not Linux fsync">
        <p>
          On macOS, <code>fsync()</code> pushes data to the drive but does <strong>not</strong> force the drive to empty its own volatile
          write cache, so a power cut can still lose it. That's why "fsync each" was still 48,000/s. The real durability barrier is{" "}
          <code>fcntl(fd, F_FULLFSYNC)</code>: 239 records/s, about 4 ms each. On Linux, <code>fsync</code> itself issues the cache
          flush, so Linux "each" numbers look like the F_FULLFSYNC row: from a few hundred per second on consumer SSDs to tens of
          thousands on enterprise SSDs with power-loss protection. Postgres on macOS offers <code>wal_sync_method = fsync_writethrough</code>{" "}
          for exactly this reason.
        </p>
      </Callout>
      <Rows
        title="What the numbers mean (full = F_FULLFSYNC, the real durability barrier on macOS)"
        head={["mode", "records/s", "a crash of the process loses", "a power cut loses"]}
        rows={[
          ["none", "587,189", "nothing", "everything not yet written back (up to ~30 s)"],
          ["fsync every 100 (macOS)", "370,272", "nothing", "possibly recent records (drive cache)"],
          ["fsync each (macOS)", "48,095", "nothing", "possibly recent records (drive cache)"],
          ["F_FULLFSYNC every 100", "19,724", "nothing", "at most the last 99 records"],
          ["F_FULLFSYNC each", "239", "nothing", "nothing acknowledged"],
        ]}
        hl={[4, 5]}
        note="Batching ('every 100') is how databases get both: group commit flushes many transactions with one sync."
      />

      <h3>kill -9 loses nothing; power-off does</h3>
      <Code id="kill" file="killtest.sh" code={KILLTEST_SH} output={KILLTEST_OUT}
        note="Real run on macOS. Every record whose write() returned is in the file, complete (size is a multiple of 64), even with no fsync at all." />
      <p>
        <code>kill -9</code> kills the <em>process</em>; the dirty pages belong to the <em>kernel</em>, which keeps running and writes them
        back later. Only a kernel crash or power loss throws the page cache away. The roadmap's second half of the experiment, powering off
        a VM mid-run and counting again, wasn't run here (it needs a Linux VM you can hard-stop); expect the "none" and "every 100" modes
        to lose their most recent records and fsync-each to lose none that it acknowledged.
      </p>
      <Deep title="Postgres synchronous_commit and fsyncgate">
      <Callout kind="modern" title="Postgres synchronous_commit is this exact trade-off">
        <p>
          On <code>COMMIT</code>, Postgres writes the transaction's WAL (write-ahead log) records and, with{" "}
          <code>synchronous_commit = on</code> (default), waits for the WAL <code>fsync</code> before replying "COMMIT". With{" "}
          <code>off</code>, it replies first and the WAL writer flushes within about 3 × <code>wal_writer_delay</code> (default 200 ms):
          a crash can lose the last ~600 ms of "committed" transactions, but never corrupts the database. Concurrent commits share one
          fsync (group commit), like our "every 100" mode. In 2018 Postgres found that after a failed <code>fsync</code> Linux could drop
          the dirty pages and report success on a retry ("fsyncgate"); since then Postgres treats an fsync failure as a crash and
          recovers from WAL. The database side (WAL records, redo, commit) is in the DBMS course's{" "}
          <a href="#/dbms/acid-internals">ACID internals</a> lesson.
        </p>
      </Callout>
      </Deep>
      <Exercise
        title="Write it: a crash-safe save"
        hint={<>Four steps: write temp, fsync temp, rename, fsync the directory. Check every return value.</>}
        solution={
          <Code id="savecfg" file="savecfg.c (solution sketch)" code={String.raw`#include <fcntl.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

int save(const char *text) {
    int fd = open("config.txt.tmp", O_WRONLY | O_CREAT | O_TRUNC, 0644);
    if (fd < 0) return -1;
    if (write(fd, text, strlen(text)) != (ssize_t)strlen(text) || fsync(fd) != 0) { close(fd); return -1; }
    close(fd);
    if (rename("config.txt.tmp", "config.txt") != 0) return -1;
    int dir = open(".", O_RDONLY);
    if (dir < 0) return -1;
    int r = fsync(dir);              /* without this, a power cut can undo the rename */
    close(dir);
    return r;
}

int main(void) { printf("save -> %d\n", save("port=8080\n")); return 0; }`} />
        }
      >
        <p>
          Write a C function <code>int save(const char *text)</code> that replaces <code>config.txt</code> so that after a power cut
          the file holds either the complete old text or the complete new text. Return 0 on success, -1 on any failure. Which single
          line would you lose most often if you wrote it from memory?
        </p>
      </Exercise>
      <Exercise
        title="Think it through: which call?"
        solution={
          <Points>
            <li><strong>a)</strong> <code>fdatasync</code> after each record (or <code>O_DSYNC</code>): you need the data, not the mtime.</li>
            <li><strong>b)</strong> Nothing per write; one <code>fsync</code> at the end (or none, if you can re-run the job).</li>
            <li><strong>c)</strong> <code>O_DIRECT</code> alone is not enough; add <code>fdatasync</code> (or open with <code>O_DIRECT | O_DSYNC</code>).</li>
          </Points>
        }
      >
        <p>Pick the cheapest correct option for each:</p>
        <Points>
          <li>a) A bank's transaction log: a record must survive a power cut before you reply "done".</li>
          <li>b) A batch job writing a 2 GB report that can simply be regenerated if the machine crashes.</li>
          <li>c) A database that opens files with <code>O_DIRECT</code> and claims that makes commits durable.</li>
        </Points>
      </Exercise>

      <h2>Redirection and pipes with dup2 and pipe</h2>
      <p>
        A shell implements <code>ls &gt; out.txt</code> by rearranging the child's fd table <em>before</em> <code>exec</code>:{" "}
        <code>dup2(fd, 1)</code> makes fd 1 point at the same open-file entry as <code>fd</code>. <code>ls</code> just writes to fd 1, as
        always. A pipe (<code>ls | wc -l</code>) is a kernel buffer with a read end and a write end; the left child's stdout is the write
        end and the right child's stdin is the read end.
      </p>
      <Deep title="Step through a tiny shell doing > and | (shell.c)">
      <Stepper
        code="shell"
        after={
          <Code id="shell" file="shell.c" code={SHELL_C} hl="10,21,23,29,34" output={SHELL_OUT}
            note="Real run on macOS (asha/ holds three files). wc pads its number with spaces on macOS." />
        }
      >
        <Step line={9} caption={<>In the child, <code>open("out.txt")</code> takes the lowest free slot: fd 3.</>}>
          <Rows head={["fd", "points to"]} rows={[["0", "terminal"], ["1", "terminal"], ["2", "terminal"], ["3", "out.txt (offset 0)"]]} hl={[4]} />
        </Step>
        <Step line={10} caption={<><code>dup2(3, 1)</code>: close whatever fd 1 was and make it share fd 3's entry.</>}>
          <Rows head={["fd", "points to"]} rows={[["0", "terminal"], ["1", "out.txt (offset 0)"], ["2", "terminal"], ["3", "out.txt (offset 0)"]]} hl={[2]} />
        </Step>
        <Step line={11} caption={<><code>close(3)</code>: the file stays open through fd 1.</>}>
          <Rows head={["fd", "points to"]} rows={[["0", "terminal"], ["1", "out.txt"], ["2", "terminal"]]} />
        </Step>
        <Step line={12} caption={<><code>exec("ls")</code> replaces the program but <em>keeps the fd table</em>. ls writes its listing to fd 1, which is now out.txt.</>}>
          <Rows head={["fd", "points to"]} rows={[["0", "terminal"], ["1", "out.txt ← notes.txt, todo.txt, trip.txt"], ["2", "terminal"]]} hl={[2]} />
        </Step>
      </Stepper>
      <Flow
        caption={<>The pipeline after both children have called <code>dup2</code> and closed the spare ends. When ls exits, the last write end closes, and wc's read returns 0 (EOF). If any process (the parent!) keeps a write end open, wc waits forever.</>}
        chart={`flowchart LR
  LS["child 1: ls asha<br/>fd 1 = pipe write end"] -- "notes.txt todo.txt trip.txt" --> PB["kernel pipe buffer<br/>64 KB on Linux"]
  PB --> WC["child 2: wc -l<br/>fd 0 = pipe read end"]
  WC --> T["terminal: 3"]`}
      />
      </Deep>

      <h2>For interviews: file allocation methods</h2>
      <Table
        head={["Method", "How blocks are found", "Random access", "Fragmentation", "Used in"]}
        rows={[
          ["Contiguous", "start block + length", "✓ fast (start + i)", "external: files can't grow, holes appear", "CD-ROMs, extents (partly)"],
          ["Linked", "each block points to the next", "✗ must walk the chain", "none external; a lost pointer loses the rest", "FAT keeps the links in one table (File Allocation Table)"],
          ["Indexed", "an index block (inode) lists all blocks", "✓ one lookup (plus indirect levels)", "none external; index costs space", "Unix inodes, ext2/3"],
        ]}
      />
      <Rows
        title="Asha's notes.txt after the append (two blocks: 88 holds 'buy milk', 89 holds 'call Ravi'), under each method"
        head={["Method", "What the file system records", "To find the second block"]}
        rows={[
          ["Contiguous", "directory entry: start = 88, length = 2", "88 + 1 = block 89, no lookup"],
          ["Linked (FAT)", "directory entry: first block = 88; FAT[88] = 89, FAT[89] = EOF", "follow FAT[88] → 89 (one hop per block)"],
          ["Indexed", "inode 57: pointer 0 = 88, pointer 1 = 89", "inode 57's pointer 1 → 89"],
        ]}
        note="If notes.txt later needs a third block and 90 belongs to another file, contiguous allocation must move the whole file; FAT and the inode just record whichever block is free."
      />

      <Exercise
        title="Work it out: allocation methods"
        hint={<>For linked allocation, count the blocks you must read to reach block 50, including block 50 itself.</>}
        solution={
          <Points>
            <li><strong>Contiguous:</strong> block 50 is at start + 50 = 1,000 + 50 = 1,050. <strong>1 read</strong> (just the data).</li>
            <li><strong>Linked, pointers inside the blocks:</strong> each block names the next, so you read blocks 0, 1, …, 50: <strong>51 reads</strong>.</li>
            <li><strong>Linked with a FAT in memory:</strong> follow 50 FAT entries in RAM, then <strong>1 disk read</strong>. That is why FAT keeps the links in a table.</li>
            <li><strong>Indexed (inode in memory, 12 direct pointers, 1024 per pointer block):</strong> block 50 is past the 12 direct ones, so read the single-indirect block, then the data: <strong>2 reads</strong>.</li>
          </Points>
        }
      >
        <p>
          A 200-block file starts at block 1,000. You want its block number 50 (counting from 0). How many disk reads does each method
          need, assuming the directory entry (or inode) is already in memory? Do contiguous, linked (next pointer stored in each block),
          linked with the FAT cached in RAM, and indexed (12 direct pointers, then single indirect).
        </p>
      </Exercise>
      <p>
        Disk access time, disk scheduling (FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK) and RAID have their own lesson next:{" "}
        <a href="#/os/disks">Disks, RAID and disk scheduling</a>.
      </p>

      <h2>Predict the output</h2>
      <Trap n={1} title="write() returned 9" tag="page cache" q="Asha's app gets 9 back from write(), shows 'Saved!', and the laptop loses power one second later (no fsync). Is the note on disk?">
        <p>
          Probably not. <code>write()</code> only copied the bytes into the page cache. On Linux, dirty pages are written back after up to
          about 30 s (<code>dirty_expire_centisecs = 3000</code>). Only <code>fsync</code> (or <code>F_FULLFSYNC</code> on macOS)
          returning tells you the data is durable.
        </p>
      </Trap>
      <Trap n={2} title="Link count" tag="links" code={`$ echo "buy milk" > notes.txt
$ ln notes.txt a.txt
$ ln notes.txt b.txt
$ ln -s notes.txt c.txt
$ rm notes.txt
$ cat a.txt c.txt`}>
        <p>
          Link count went 1 → 2 → 3 (the symlink doesn't count) → 2 after <code>rm</code>. <code>cat a.txt</code> prints "buy milk";{" "}
          <code>cat c.txt</code> fails with "No such file or directory" because c.txt stores the path "notes.txt", which is gone.
        </p>
      </Trap>
      <Trap n={3} title="kill -9 halfway through" tag="durability" q="A process appends 300,000 records with no fsync and is killed with kill -9. How many records are in the file?">
        <p>
          All of them whose <code>write()</code> returned, complete: our run had 305,074 records and size % 64 = 0. The page cache belongs
          to the kernel, which outlives the process. Power loss is a different story.
        </p>
      </Trap>
      <Trap n={4} title="The pipe that never ends" tag="pipe" q="In shell.c's pipeline(), delete the parent's close(p[0]); close(p[1]); line. What happens?">
        <p>
          <code>ls</code> finishes, but <code>wc -l</code> never prints and the program hangs in <code>wait</code>. wc reads until EOF,
          and EOF on a pipe only arrives when <em>every</em> write end is closed; the parent still holds one.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="What is an inode? What does it contain, and what doesn't it?">
        <Four
          d={<>A fixed-size on-disk record that represents one file, identified by its inode number.</>}
          m={<>It stores type, permissions, owner, size, timestamps (atime/mtime/ctime), link count and block pointers (12 direct + single/double/triple indirect in ext2; extents in ext4). The name is not inside: directories map names to inode numbers.</>}
          t={<>Separating names from files makes hard links and atomic rename cheap, but path lookup needs a read per component, which is why kernels cache dentries. A fixed inode table can run out (<code>df -i</code>) even when space remains.</>}
          r={<>With 4 KB blocks and 4-byte pointers the classic scheme reaches about 4 TB; <code>stat notes.txt</code> showed Inode 114557, Links 1, Blocks 8 for our 9-byte note.</>}
        />
      </QA>
      <QA level="basic" q="Hard link vs soft link?">
        <Four
          d={<>A hard link is another directory entry for the same inode; a soft link is a separate file containing a path.</>}
          m={<>Hard link: increments the inode's link count; data is freed when the count hits 0 and nobody has it open. Soft link: has its own inode; the kernel resolves the stored path at open time.</>}
          t={<>Hard links survive renames and deletes of other names but can't cross file systems or point at directories. Soft links can do both but dangle if the target moves.</>}
          r={<>In our run, deleting notes.txt left backup.txt readable and shortcut.txt broken. Deployment tools switch releases with a symlink (<code>current → releases/v42</code>); backup tools like <code>rsnapshot</code> use hard links to share unchanged files.</>}
        />
      </QA>
      <QA level="mid" q="write() vs fsync(): when is data actually safe?">
        <Four
          d={<><code>write</code> copies data into the kernel's page cache; <code>fsync</code> forces a file's dirty data and metadata to stable storage and waits.</>}
          m={<>Dirty pages are written back by flusher threads after a timeout or memory pressure. fsync writes them now and issues a device cache flush (on Linux). A process crash keeps the page cache; a kernel crash or power loss doesn't.</>}
          t={<>fsync per write is durable but slow (239/s with F_FULLFSYNC on our Mac vs 587k/s without). Batching (every 100) or group commit amortizes the cost; skipping it risks the last seconds of data.</>}
          r={<>Postgres <code>synchronous_commit</code>, Redis <code>appendfsync always|everysec|no</code> and Kafka's reliance on replication instead of per-message fsync are all choices on this curve.</>}
        />
      </QA>
      <QA level="mid" q="Walk through what happens on disk for open(&quot;/home/asha/notes.txt&quot;).">
        <Four
          d={<>Path resolution: turning a path into an inode, one component at a time, starting at the root inode.</>}
          m={<>Read root inode (2) → root's directory data → find "home" → read that inode (check search permission) → its data → "asha" → … → read notes.txt's inode, check permission, create an open-file table entry with offset 0, return the lowest free fd (3).</>}
          t={<>7 reads uncached for a 3-level path; deep paths and huge directories cost more. Caches (dentry, inode, page) make repeat opens nearly free, at the cost of memory.</>}
          r={<>ext4 indexes large directories with a hash tree (htree) so finding a name doesn't scan every entry; <code>strace</code> shows the single <code>openat</code> call that triggers all of this.</>}
        />
      </QA>
      <QA level="mid" q="How does journaling keep a file system consistent? Data vs metadata journaling?">
        <Four
          d={<>Journaling writes an intended change to a log before applying it in place, so a crash can be repaired by replaying the log instead of scanning the disk.</>}
          m={<>Write TxB + blocks to the journal, flush, write TxE (commit), then checkpoint to the final locations, then free the journal space. On recovery, replay committed transactions, ignore uncommitted ones. Ordered (metadata) mode writes data blocks to their final place before committing the metadata.</>}
          t={<>Data journaling writes data twice but makes data and metadata atomic together. Ordered mode is faster and never points metadata at garbage, but a crash can leave a file with old-plus-new data. fsck alternative: no runtime cost, but recovery time grows with disk size.</>}
          r={<>ext4 defaults to <code>data=ordered</code>; Postgres's WAL and the InnoDB redo log apply the same idea to database pages.</>}
        />
      </QA>
      <QA level="basic" q="Compare contiguous, linked and indexed file allocation.">
        <Four
          d={<>Three ways a file system records which disk blocks belong to a file: one run of blocks (contiguous), a chain of blocks (linked), or a list of block numbers in an index block (indexed).</>}
          m={<>Contiguous stores start + length, so block i is at start + i. Linked stores the first block, and each block (or a FAT entry) names the next. Indexed keeps all block numbers in an index block, the inode, with indirect blocks for big files.</>}
          t={<>Contiguous: fastest sequential and random access, but external fragmentation and files can't grow easily. Linked: no external fragmentation, easy growth, but random access walks the chain and one bad pointer loses the rest. Indexed: fast random access and easy growth, at the cost of index blocks (and extra reads through indirect levels).</>}
          r={<>FAT (USB sticks) is linked allocation with the links kept in one table; ext2/ext3 inodes are indexed; ext4, XFS and APFS use extents, which are contiguous runs listed in an index: a mix of both.</>}
        />
      </QA>

      <Callout kind="do" title="Practice (about 4 hours)">
        <Points>
          <li>
            OSTEP ch 39 Files and Directories (do its code homework: write your own <code>stat</code>, <code>ls -l</code>,{" "}
            <code>tail</code>), ch 40 File System Implementation (<code>python3 vsfs.py -n 6 -s 17</code>, then with <code>-r</code>;
            check with <code>-c</code>), ch 42 Crash Consistency (its <code>fsck.py</code> homework; check with <code>-c</code>).
          </li>
          <li>Mythili Vutukuru lectures 17–20 (the I/O and file-system lectures), and her I/O + file-system problem set.</li>
          <li>
            The fsync experiment on a Linux VM: 100,000 records, three modes, report records/s; <code>kill -9</code> each mode and count
            records; then hard power-off the VM mid-run and count again.
          </li>
          <li>
            (Full lane only.) Add <code>&gt;</code> and <code>|</code> to the <a href="#/os/fork-exec">OS-3 shell</a> with <code>dup2</code> and <code>pipe</code>; while
            it runs, inspect <code>/proc/&lt;pid&gt;/fd</code>.
          </li>
          <li>
            Numericals: max file size for 1 KB blocks, 4-byte pointers, 10 direct + 1 single + 1 double (answer: 10 KB + 256 KB + 64 MB =
            65,802 KB).
          </li>
        </Points>
      </Callout>

      <Recap
        items={[
          <>fd → open-file entry (offset, flags) → inode. Separate <code>open</code>s get separate offsets; <code>dup</code> and <code>fork</code> share one.</>,
          <>An inode holds everything but the name; directories map names to inode numbers. Max size = (direct + n + n² + n³) × block.</>,
          <>Path lookup reads an inode and a directory block per component: 7 reads for /home/asha/notes.txt uncached.</>,
          <>Hard link = same inode, link count + 1; soft link = file containing a path, can dangle.</>,
          <>One append = 3 writes; journaling (write intent, commit, checkpoint) makes it atomic without fsck.</>,
          <><code>write</code> lands in the page cache; only <code>fsync</code> (F_FULLFSYNC on macOS) makes it durable. kill -9 loses nothing; power loss does.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can trace, block by block, the inodes and directory blocks read by <code>open("/a/b")</code>, and name what gets written when you append a block.</>,
          <>You can explain hard vs soft links using inode numbers and link counts, and predict what survives an <code>rm</code>.</>,
          <>You ran (or can explain) the fsync experiment: ops/s for no fsync, fsync each, fsync every 100, and why kill -9 loses nothing while power-off does.</>,
          <>You can explain how this connects to Postgres <code>synchronous_commit</code> and group commit.</>,
          <>You can compute a max file size from block and pointer sizes, (disk head movement now lives in <a href="#/os/disks">Disks, RAID and disk scheduling</a>).</>,
          <>You can write the safe-save sequence (temp file, fsync, rename, fsync the directory) and say what fdatasync, O_DSYNC and O_DIRECT do and don't guarantee.</>,
        ]}
      />
    </>
  );
}

/* ================================================================== */
/* Lesson 2: disks, RAID and disk scheduling                           */
/* ================================================================== */

function DisksBody() {
  return (
    <>
      <Scenario
        title="The college lab's file server"
        cast={[
          ["labserver", "the CS department's file server; every student's home directory, including /home/asha, lives on it"],
          ["4 hard disks", "2 TB each, spinning at 7,200 RPM"],
          ["the head", "the tiny arm-mounted reader that must move to the right track before any data can be read"],
          ["request queue", "the list of disk positions 40 students' programs are waiting on at the same moment"],
        ]}
      >
        <p>
          Asha's laptop has an SSD, but her notes are also copied to the lab's file server, which still uses spinning hard disks because
          they are cheap per terabyte. Two questions decide how that server feels: how long does one read take, and what happens when 40
          students read at once? A third decides whether anyone loses work: what if one of the four disks dies? This lesson answers all
          three with the numericals interviews and exams ask.
        </p>
      </Scenario>

      <h2>Inside a hard disk</h2>
      <p>
        A hard disk stores data on spinning <strong>platters</strong>. Each platter surface is divided into rings called{" "}
        <strong>tracks</strong>, and each track into <strong>sectors</strong> (traditionally 512 bytes, now often 4 KB). The same track
        number on every surface together forms a <strong>cylinder</strong>. An arm moves a <strong>head</strong> over the right track,
        then waits for the right sector to spin underneath it.
      </p>
      <Flow
        caption={<>Reading one block from labserver's disk is three waits in a row. Their sum is the <strong>access time</strong>.</>}
        chart={`flowchart LR
  R["request: read block of /home/asha/notes.txt"] --> S["1. seek<br/>arm moves the head to the right track"]
  S --> L["2. rotational latency<br/>wait for the sector to spin under the head"]
  L --> T["3. transfer<br/>sector passes under the head, bytes flow"]
  T --> D["data in RAM (by DMA)"]`}
      />

      <h2>Disk access time</h2>
      <Points>
        <li><strong>Seek time:</strong> moving the arm. Datasheets give an <em>average</em> seek, usually 4–12 ms.</li>
        <li>
          <strong>Rotational latency:</strong> one full rotation takes 60 / RPM seconds. On average the sector is half a rotation away,
          so average latency = 0.5 × 60 / RPM.
        </li>
        <li><strong>Transfer time:</strong> size of the request / transfer rate.</li>
      </Points>
      <p>
        <strong>Access time = seek + rotational latency + transfer.</strong> Worked for one of labserver's disks: average seek 9 ms,
        7,200 RPM, transfer rate 150 MB/s. (In these numericals 1 MB = 1,000 KB, as disk makers count.)
      </p>
      <Rows
        title="Reading 4 KB at a random place vs 1 MB in one go"
        head={["part", "4 KB random read", "1 MB sequential read"]}
        rows={[
          ["seek", "9 ms", "9 ms"],
          ["rotational latency", "0.5 × 60 / 7200 s = 4.167 ms", "4.167 ms"],
          ["transfer", "4 KB / 150,000 KB/s = 0.027 ms", "1,000 KB / 150,000 KB/s = 6.667 ms"],
          ["access time", "13.19 ms", "19.83 ms"],
        ]}
        hl={[4]}
        note="The 4 KB read spends 99.8% of its time waiting. One disk does only about 1000 / 13.19 ≈ 76 random 4 KB reads per second, about 0.3 MB/s, against 150 MB/s for sequential reads. That gap is why file systems try to keep a file's blocks together and why the OS schedules requests."
      />
      <Exercise
        title="Work it out: a fast server disk"
        solution={
          <>
            <p>Rotation = 60 / 15,000 s = 4 ms, so average latency = 2 ms. Transfer = 8 KB / 200,000 KB/s = 0.04 ms.</p>
            <p>Access = 4 + 2 + 0.04 = <strong>6.04 ms</strong>, so about 1000 / 6.04 ≈ <strong>165 random reads per second</strong>.</p>
          </>
        }
      >
        <p>
          A 15,000 RPM disk has an average seek of 4 ms and transfers 200 MB/s. What is the average time to read one random 8 KB block,
          and roughly how many such reads can it do per second?
        </p>
      </Exercise>
      <Exercise
        title="Work it out: contiguous vs scattered"
        hint={<>A contiguous file pays seek + latency once. A scattered one pays it for every block.</>}
        solution={
          <>
            <p>Average latency = 0.5 × 60 / 5400 s = 5.556 ms.</p>
            <p>
              Contiguous: 12 + 5.556 + (10,000 KB / 100,000 KB/s = 100 ms) = <strong>117.6 ms</strong>.
            </p>
            <p>
              Scattered: each 4 KB block costs 12 + 5.556 + 0.04 = 17.596 ms; × 2,500 = <strong>43,989 ms ≈ 44 s</strong>, about 374
              times slower. This is what fragmentation costs on a hard disk.
            </p>
          </>
        }
      >
        <p>
          A laptop disk: 5,400 RPM, average seek 12 ms, 100 MB/s. Read a 10 MB file (a) stored contiguously, one seek and one rotational
          wait, then a continuous transfer; (b) scattered as 2,500 separate 4 KB blocks, each needing its own seek and rotational wait.
        </p>
      </Exercise>
      <Exercise
        title="Work it out: from sectors per track"
        hint={<>The head reads one whole track per rotation, so one sector takes rotation time / sectors per track.</>}
        solution={
          <>
            <p>Rotation = 60 / 10,000 s = 6 ms; average latency = 3 ms.</p>
            <p>One sector = 6 ms / 400 = 0.015 ms.</p>
            <p>Access = 5 + 3 + 0.015 = <strong>8.015 ms</strong>.</p>
          </>
        }
      >
        <p>
          A 10,000 RPM disk has 400 sectors of 512 bytes per track and an average seek of 5 ms. How long does reading one random sector
          take on average?
        </p>
      </Exercise>

      <h2>Disk scheduling (worked numerical)</h2>
      <p>
        Seeks dominate, so when several requests are waiting the OS (or the drive) reorders them to cut total head movement. The{" "}
        <strong>request queue</strong> is the list of cylinders waiting to be read. The classic algorithms:
      </p>
      <Points>
        <li><strong>FCFS</strong> (first come, first served): serve requests in arrival order.</li>
        <li><strong>SSTF</strong> (shortest seek time first): always go to the nearest pending cylinder.</li>
        <li><strong>SCAN</strong> (the elevator): move in one direction serving requests, go all the way to the <em>last cylinder</em>, then reverse.</li>
        <li><strong>C-SCAN</strong> (circular SCAN): sweep to the last cylinder, jump back to cylinder 0, sweep the same way again.</li>
        <li><strong>LOOK</strong> and <strong>C-LOOK</strong>: like SCAN and C-SCAN, but turn (or jump) at the last <em>request</em> instead of the disk's edge.</li>
      </Points>
      <p>
        Classic question: cylinders 0–199, head at <strong>53</strong>, queue <strong>98, 183, 37, 122, 14, 124, 65, 67</strong>. For
        SCAN/LOOK the head is moving toward larger numbers.
      </p>
      <Rows
        title="Total head movement (cylinders)"
        head={["Algorithm", "Service order", "Total"]}
        rows={[
          ["FCFS", "53 → 98 → 183 → 37 → 122 → 14 → 124 → 65 → 67", "640"],
          ["SSTF (nearest next)", "53 → 65 → 67 → 37 → 14 → 98 → 122 → 124 → 183", "236"],
          ["SCAN (elevator, to the end)", "53 → 65 → 67 → 98 → 122 → 124 → 183 → 199 → 37 → 14", "146 + 185 = 331"],
          ["C-SCAN (one direction, wrap)", "53 → … → 183 → 199 → jump to 0 → 14 → 37", "146 + 199 + 37 = 382 (183 if the jump isn't counted)"],
          ["LOOK (turn at last request)", "53 → 65 → … → 183 → 37 → 14", "130 + 169 = 299"],
          ["C-LOOK", "53 → … → 183 → jump to 14 → 37", "130 + 169 + 23 = 322 (153 if the jump isn't counted)"],
        ]}
        hl={[2]}
        note="Computed by hand and checked with a short Python script. Textbooks differ on whether the C-SCAN/C-LOOK return sweep counts: state your assumption in the exam. With the head moving toward 0, SCAN gives 53 + 183 = 236."
      />
      <Flow
        caption={<>SSTF's path with the distance of each move: 12 + 2 + 30 + 23 + 84 + 24 + 2 + 59 = 236.</>}
        chart={`flowchart LR
  H["53"] -- "12" --> A["65"] -- "2" --> B["67"] -- "30" --> C["37"] -- "23" --> D["14"]
  D -- "84" --> E["98"] -- "24" --> F["122"] -- "2" --> G["124"] -- "59" --> I["183"]`}
      />
      <Flow
        caption={<>C-LOOK's path: sweep up to the last request (183), jump back to the lowest pending request (14), sweep up again. 130 + 169 (jump) + 23 = 322.</>}
        chart={`flowchart LR
  H["53"] -- "12" --> A["65"] -- "2" --> B["67"] -- "31" --> C["98"] -- "24" --> D["122"]
  D -- "2" --> E["124"] -- "59" --> F["183"]
  F -. "jump back: 169" .-> G["14"] -- "23" --> I["37"]`}
      />
      <Points>
        <li>
          <strong>SSTF</strong> minimizes movement greedily but can <em>starve</em> far requests if near ones keep arriving.
        </li>
        <li>
          <strong>SCAN/LOOK</strong> bound the wait; <strong>C-SCAN/C-LOOK</strong> give more uniform waits because every request is
          served on the same sweep direction.
        </li>
        <li>
          SSDs have no head: Linux uses <code>none</code> or <code>mq-deadline</code> for NVMe, and the interesting work moves into the
          SSD's own firmware.
        </li>
      </Points>

      <Callout kind="tip" title="Conventions used in every exercise below">
        <p>
          SCAN goes to the last cylinder of the disk before reversing. C-SCAN goes to the last cylinder, jumps to the other end, and
          continues in the same direction; C-LOOK jumps from the last request to the farthest request on the other side. Answers give
          the total <em>with</em> the jump counted and, in brackets, without it. Ties in SSTF go to the lower cylinder (none occur here).
        </p>
      </Callout>
      <Exercise
        title="Work it out: queue 1"
        solution={
          <Rows head={["Algorithm", "Service order", "Total"]} rows={[
            ["FCFS", "50 → 82 → 170 → 43 → 140 → 24 → 16 → 190", "32 + 88 + 127 + 97 + 116 + 8 + 174 = 642"],
            ["SSTF", "50 → 43 → 24 → 16 → 82 → 140 → 170 → 190", "7 + 19 + 8 + 66 + 58 + 30 + 20 = 208"],
            ["SCAN", "50 → 82 → 140 → 170 → 190 → 199 → 43 → 24 → 16", "149 + 183 = 332"],
            ["C-SCAN", "50 → … → 190 → 199 → jump to 0 → 16 → 24 → 43", "149 + 199 + 43 = 391 (192)"],
            ["LOOK", "50 → … → 190 → 43 → 24 → 16", "140 + 174 = 314"],
            ["C-LOOK", "50 → … → 190 → jump to 16 → 24 → 43", "140 + 174 + 27 = 341 (167)"],
          ]} />
        }
      >
        <p>
          Cylinders 0–199. Head at <strong>50</strong>, moving toward larger numbers. Queue: <strong>82, 170, 43, 140, 24, 16, 190</strong>.
          Find the total head movement for FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK.
        </p>
      </Exercise>
      <Exercise
        title="Work it out: queue 2 (head moving down)"
        hint={<>Moving toward 0 means SCAN goes down to cylinder 0 first, and C-SCAN jumps from 0 to 499.</>}
        solution={
          <>
            <Rows head={["Algorithm", "Service order", "Total"]} rows={[
              ["FCFS", "100 → 23 → 89 → 132 → 42 → 187 → 410 → 300", "77 + 66 + 43 + 90 + 145 + 223 + 110 = 754"],
              ["SSTF", "100 → 89 → 132 → 187 → 300 → 410 → 42 → 23", "11 + 43 + 55 + 113 + 110 + 368 + 19 = 719"],
              ["SCAN", "100 → 89 → 42 → 23 → 0 → 132 → 187 → 300 → 410", "100 + 410 = 510"],
              ["C-SCAN", "100 → … → 23 → 0 → jump to 499 → 410 → 300 → 187 → 132", "100 + 499 + 367 = 966 (467)"],
              ["LOOK", "100 → 89 → 42 → 23 → 132 → 187 → 300 → 410", "77 + 387 = 464"],
              ["C-LOOK", "100 → … → 23 → jump to 410 → 300 → 187 → 132", "77 + 387 + 278 = 742 (355)"],
            ]} />
            <p>
              Notice SSTF (719) did <em>worse</em> than LOOK (464): greedy nearest-first wandered up to 410 and then had to come all the
              way back for 42 and 23. SSTF is not optimal, only locally greedy.
            </p>
          </>
        }
      >
        <p>
          Cylinders 0–499. Head at <strong>100</strong>, moving toward <strong>0</strong>. Queue: <strong>23, 89, 132, 42, 187, 410, 300</strong>.
          Same six algorithms. Which one wins, and is SSTF the best?
        </p>
      </Exercise>
      <Exercise
        title="Work it out: queue 3 (a bigger disk)"
        solution={
          <>
            <Rows head={["Algorithm", "Service order", "Total"]} rows={[
              ["FCFS", "345 → 123 → 874 → 692 → 475 → 105 → 376 → 980 → 20", "222 + 751 + 182 + 217 + 370 + 271 + 604 + 960 = 3,577"],
              ["SSTF", "345 → 376 → 475 → 692 → 874 → 980 → 123 → 105 → 20", "31 + 99 + 217 + 182 + 106 + 857 + 18 + 85 = 1,595"],
              ["SCAN", "345 → … → 980 → 999 → 123 → 105 → 20", "654 + 979 = 1,633"],
              ["C-SCAN", "345 → … → 980 → 999 → jump to 0 → 20 → 105 → 123", "654 + 999 + 123 = 1,776 (777)"],
              ["LOOK", "345 → … → 980 → 123 → 105 → 20", "635 + 960 = 1,595"],
              ["C-LOOK", "345 → … → 980 → jump to 20 → 105 → 123", "635 + 960 + 103 = 1,698 (738)"],
            ]} />
            <p>Here SSTF and LOOK happen to pick the same order, so they tie at 1,595.</p>
          </>
        }
      >
        <p>
          Cylinders 0–999. Head at <strong>345</strong>, moving toward larger numbers. Queue:{" "}
          <strong>123, 874, 692, 475, 105, 376, 980, 20</strong>.
        </p>
      </Exercise>
      <Exercise
        title="Work it out: the classic queue, head moving down"
        solution={
          <Rows head={["Algorithm", "Service order", "Total"]} rows={[
            ["SCAN", "53 → 37 → 14 → 0 → 65 → 67 → 98 → 122 → 124 → 183", "53 + 183 = 236"],
            ["C-SCAN", "53 → 37 → 14 → 0 → jump to 199 → 183 → 124 → 122 → 98 → 67 → 65", "53 + 199 + 134 = 386 (187)"],
            ["LOOK", "53 → 37 → 14 → 65 → … → 183", "39 + 169 = 208"],
            ["C-LOOK", "53 → 37 → 14 → jump to 183 → 124 → … → 65", "39 + 169 + 118 = 326 (157)"],
          ]} />
        }
      >
        <p>
          Redo the worked example above (cylinders 0–199, head 53, queue 98, 183, 37, 122, 14, 124, 65, 67), but with the head moving
          toward <strong>0</strong>. Find SCAN, C-SCAN, LOOK and C-LOOK. FCFS and SSTF don't change: why?
        </p>
      </Exercise>

      <h2>RAID: many disks acting as one</h2>
      <p>
        labserver has 4 disks. Used separately, one dead disk means some students lose everything. <strong>RAID</strong> (Redundant
        Array of Independent Disks) combines several disks so the OS sees one big, faster or safer disk. It uses three tricks:
      </p>
      <Points>
        <li><strong>Striping:</strong> split data into chunks and spread consecutive chunks across disks, so they can be read in parallel.</li>
        <li><strong>Mirroring:</strong> keep an identical copy of each chunk on a second disk.</li>
        <li>
          <strong>Parity:</strong> store the XOR of the chunks in a stripe on one more disk. XOR (⊕) of bits is 1 when an odd number of
          them are 1. If any one chunk is lost, XOR of the survivors rebuilds it.
        </li>
      </Points>
      <Rows
        title="Parity on three of labserver's data disks (one 4-bit chunk each)"
        head={["", "disk 0", "disk 1", "disk 2", "parity disk"]}
        rows={[
          ["stored", "1011", "0110", "1100", "1011 ⊕ 0110 ⊕ 1100 = 0001"],
          ["disk 1 dies", "1011", "?", "1100", "0001"],
          ["rebuild", "", "1011 ⊕ 1100 ⊕ 0001 = 0110", "", ""],
        ]}
        hl={[3]}
      />
      <Table
        head={["Level", "Idea", "Min disks", "Usable space (n disks of size S)", "Survives", "Reads / writes"]}
        rows={[
          ["RAID 0", "striping only", "2", "n × S", "no failure at all", "fastest reads and writes; one dead disk loses everything"],
          ["RAID 1", "mirroring (usually 2 disks)", "2", "S (every disk is a copy)", "n − 1 failures", "reads from any copy; each write goes to every copy"],
          ["RAID 5", "striping + one parity chunk per stripe, rotated across disks", "3", "(n − 1) × S", "1 failure", "fast reads; a small write costs 4 I/Os"],
          ["RAID 6", "striping + two parity chunks per stripe", "4", "(n − 2) × S", "any 2 failures", "fast reads; a small write costs 6 I/Os"],
          ["RAID 10", "mirrored pairs, striped together (1 + 0)", "4", "n × S / 2", "1 for sure; up to n/2 if each is in a different pair", "fast reads and writes; each write goes to 2 disks"],
        ]}
      />
      <Rows
        title="labserver as RAID 5 (4 disks): one parity chunk per stripe, rotated so no disk holds all the parity"
        head={["stripe", "disk 0", "disk 1", "disk 2", "disk 3"]}
        rows={[
          ["0", "A1", "A2", "A3", "A parity"],
          ["1", "B1", "B2", "B parity", "B3"],
          ["2", "C1", "C parity", "C2", "C3"],
          ["3", "D parity", "D1", "D2", "D3"],
        ]}
        note="With 4 × 2 TB disks: RAID 0 gives 8 TB, RAID 5 gives 6 TB, RAID 6 and RAID 10 give 4 TB each, and a 2-disk RAID 1 mirror gives 2 TB."
      />
      <p>
        Why does a small RAID 5 write cost 4 I/Os? To change chunk A2 you must also fix the parity. New parity = old parity ⊕ old A2 ⊕
        new A2, so the disk reads old A2 and old parity (2 reads), then writes new A2 and new parity (2 writes). RAID 6 has a second
        parity chunk to read and write: 6 I/Os.
      </p>
      <Callout kind="warn" title="RAID is not a backup">
        <p>
          RAID survives a disk dying. It does not survive <code>rm -rf</code>, ransomware or a bug that writes garbage: those are copied to
          every disk instantly. Keep backups (or file-system snapshots) separately.
        </p>
      </Callout>
      <Exercise
        title="Work it out: capacity and failures"
        solution={
          <Rows head={["Level", "Usable", "Survives"]} rows={[
            ["RAID 0", "6 × 4 = 24 TB", "no failure"],
            ["RAID 5", "(6 − 1) × 4 = 20 TB", "1 disk"],
            ["RAID 6", "(6 − 2) × 4 = 16 TB", "any 2 disks"],
            ["RAID 10", "6 × 4 / 2 = 12 TB", "1 for sure; up to 3 if each failure is in a different mirror pair"],
          ]} />
        }
      >
        <p>
          A new server has <strong>6 disks of 4 TB</strong>. For RAID 0, 5, 6 and 10, give the usable capacity and how many disk failures
          it is guaranteed to survive.
        </p>
      </Exercise>
      <Exercise
        title="Work it out: rebuild a lost chunk"
        hint={<>Lost chunk = XOR of every surviving chunk in the stripe, parity included. Work 4 bits at a time.</>}
        solution={
          <>
            <p>D2 = D0 ⊕ D1 ⊕ P.</p>
            <p>First 4 bits: 0101 ⊕ 1110 = 1011; 1011 ⊕ 0011 = 1000.</p>
            <p>Last 4 bits: 1100 ⊕ 0011 = 1111; 1111 ⊕ 0110 = 1001.</p>
            <p>
              D2 = <strong>1000 1001</strong>. Check: D0 ⊕ D1 ⊕ D2 = 0011 0110 = P. ✓
            </p>
          </>
        }
      >
        <p>
          A RAID 5 stripe has D0 = <code>0101 1100</code>, D1 = <code>1110 0011</code>, parity P = <code>0011 0110</code>. The disk
          holding D2 has died. What was D2?
        </p>
      </Exercise>
      <Exercise
        title="Work it out: small random writes"
        hint={<>Total raw I/Os per second ÷ I/Os each logical write needs.</>}
        solution={
          <>
            <p>RAID 5: 5 × 150 = 750 raw I/Os/s; each small write needs 4, so 750 / 4 ≈ <strong>187 writes/s</strong>.</p>
            <p>RAID 10: 6 × 150 = 900 raw I/Os/s; each write goes to 2 disks, so 900 / 2 = <strong>450 writes/s</strong>.</p>
            <p>That is why databases with many small writes prefer RAID 10 even though it wastes half the space.</p>
          </>
        }
      >
        <p>
          Each disk does 150 random I/Os per second. Compare random 4 KB <em>writes</em> per second for RAID 5 on 5 disks and RAID 10 on 6
          disks. Ignore caches.
        </p>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="adv" q="Disk scheduling: compare SSTF, SCAN and C-LOOK. Why do SSDs not care?">
        <Four
          d={<>Algorithms that reorder pending disk requests to reduce head movement and bound waiting time.</>}
          m={<>SSTF picks the nearest request (236 cylinders in our numerical); SCAN sweeps end to end like an elevator (331); C-LOOK sweeps one way, turning at the last request and jumping back (322 counting the jump).</>}
          t={<>SSTF has low movement but can starve far requests; SCAN/LOOK bound waits; C-variants give fairer, more uniform waits at slightly more movement.</>}
          r={<>SSDs have no seek, so Linux uses <code>none</code>/<code>mq-deadline</code> on NVMe; the SSD's flash translation layer does its own scheduling and wear levelling.</>}
        />
      </QA>
      <QA level="mid" q="Explain RAID 0, 1, 5, 6 and 10. Which would you choose for a database?">
        <Four
          d={<>RAID combines disks for speed (striping), safety (mirroring or parity), or both.</>}
          m={<>RAID 0 stripes with no redundancy; RAID 1 mirrors; RAID 5 stripes with one rotated XOR parity chunk ((n − 1) × S usable, survives 1 failure); RAID 6 has two parity chunks ((n − 2) × S, survives 2); RAID 10 stripes over mirrored pairs (n × S / 2).</>}
          t={<>RAID 5/6 save space but each small write costs 4 or 6 I/Os, and rebuilding a big disk takes hours during which another failure is fatal for RAID 5. RAID 10 wastes half the space but writes fast and rebuilds by simple copying.</>}
          r={<>Write-heavy databases usually run RAID 10; large archives use RAID 6 or erasure coding (the same parity idea spread across machines, as in HDFS and S3). None of these replace backups.</>}
        />
      </QA>

      <Callout kind="do" title="Practice (about 2 hours)">
        <Points>
          <li>
            OSTEP ch 37 Hard Disk Drives: run <code>python3 disk.py -a 0</code>, <code>-a 6</code>, <code>-a 30</code>,{" "}
            <code>-a 7,30,8</code>, <code>-a 10,11,12,13</code>, and again with <code>-p SSTF</code>; check with <code>-c</code>.
          </li>
          <li>OSTEP ch 38 RAID: run <code>python3 raid.py</code> for levels 0, 1 and 5 and check with <code>-c</code>.</li>
          <li>Do every Exercise on this page on paper before opening the answer.</li>
        </Points>
      </Callout>

      <Recap
        items={[
          <>Access time = seek + rotational latency (0.5 × 60 / RPM on average) + transfer (size / rate). Random small reads are almost all waiting.</>,
          <>FCFS is fair but wanders; SSTF is greedy and can starve far requests (and isn't optimal); SCAN/LOOK sweep like an elevator; C-SCAN/C-LOOK sweep one way for uniform waits.</>,
          <>Always state whether SCAN goes to the disk's edge and whether the C-SCAN/C-LOOK jump counts.</>,
          <>RAID 0: n × S, no safety. RAID 1: copies. RAID 5: (n − 1) × S, 1 failure. RAID 6: (n − 2) × S, 2 failures. RAID 10: n × S / 2.</>,
          <>Parity is XOR; any one lost chunk is the XOR of the survivors. RAID is not a backup.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can compute a disk's average access time from seek, RPM and transfer rate.</>,
          <>You can compute total head movement for FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK on a fresh queue, stating your conventions.</>,
          <>You can give usable capacity and fault tolerance for RAID 0, 1, 5, 6 and 10, and rebuild a lost chunk with XOR.</>,
        ]}
      />
    </>
  );
}

/* ================================================================== */
/* Lesson 3: I/O, mmap and event-driven servers                        */
/* ================================================================== */

const KQECHO_C = String.raw`/* One-thread echo server for macOS/BSD using kqueue. Linux uses epoll (shown next). */
#include <arpa/inet.h>
#include <fcntl.h>
#include <stdio.h>
#include <sys/event.h>
#include <sys/socket.h>
#include <unistd.h>

int main(void) {
    int lfd = socket(AF_INET, SOCK_STREAM, 0);
    int on = 1;
    setsockopt(lfd, SOL_SOCKET, SO_REUSEADDR, &on, sizeof on);
    struct sockaddr_in addr = {.sin_family = AF_INET, .sin_port = htons(9000)};
    inet_pton(AF_INET, "127.0.0.1", &addr.sin_addr);
    bind(lfd, (struct sockaddr *)&addr, sizeof addr);
    listen(lfd, 1024);                                   /* backlog: queue of finished handshakes */
    fcntl(lfd, F_SETFL, O_NONBLOCK);

    int kq = kqueue();                                   /* the kernel's interest list */
    struct kevent ev;
    EV_SET(&ev, lfd, EVFILT_READ, EV_ADD, 0, 0, NULL);   /* tell me when lfd has a new connection */
    kevent(kq, &ev, 1, NULL, 0, NULL);

    long clients = 0;
    struct kevent ready[64];
    for (;;) {
        int n = kevent(kq, NULL, 0, ready, 64, NULL);    /* sleep until SOME fd is ready */
        for (int i = 0; i < n; i++) {
            int fd = (int)ready[i].ident;
            if (fd == lfd) {                             /* new connections waiting */
                int c;
                while ((c = accept(lfd, NULL, NULL)) >= 0) {
                    fcntl(c, F_SETFL, O_NONBLOCK);
                    EV_SET(&ev, c, EVFILT_READ, EV_ADD, 0, 0, NULL);
                    kevent(kq, &ev, 1, NULL, 0, NULL);
                    if (++clients % 2500 == 0) { printf("connections: %ld\n", clients); fflush(stdout); }
                }
            } else {                                     /* data (or EOF) on one client */
                char buf[512];
                ssize_t r = read(fd, buf, sizeof buf);
                if (r <= 0) { close(fd); clients--; }    /* close also removes it from kq */
                else write(fd, buf, r);                  /* echo back */
            }
        }
    }
}`;

const IDLE_PY = `# idle_clients.py: open N idle connections to the echo server, then use ONE of them.
import socket, sys, time
n = int(sys.argv[1])
socks = []
for i in range(n):
    socks.append(socket.create_connection(("127.0.0.1", 9000)))
print(f"client: {n} connections open, all idle")
t = time.perf_counter()
socks[1234].sendall(b"hello from customer 1234\\n")
print("client got back:", socks[1234].recv(100).decode().strip(),
      f"({(time.perf_counter() - t) * 1e6:.0f} us)")
time.sleep(10)`;

const KQ_RUN = `$ ./kqecho > server.log &
$ python3 idle_clients.py 10000 &
$ ps -o rss= -p <server pid>            # resident memory, KB
$ ps -M -p <server pid> | tail -n +2 | wc -l   # threads
$ lsof -p <server pid> | tail -n +2 | wc -l    # open files`;

const KQ_OUT = `--- server process while holding the connections:
RSS KB: 1616
threads: 1
open fds: 10008
cpu time:   0:00.05
client: 10000 connections open, all idle
client got back: hello from customer 1234 (32 us)
connections: 2500
connections: 5000
connections: 7500
connections: 10000`;

const EPOLL_C = String.raw`/* The same server for Linux, with epoll. (macOS has no epoll: not compiled or run here.) */
#define _GNU_SOURCE
#include <arpa/inet.h>
#include <stdio.h>
#include <sys/epoll.h>
#include <sys/socket.h>
#include <unistd.h>

int main(void) {
    int lfd = socket(AF_INET, SOCK_STREAM | SOCK_NONBLOCK, 0);
    int on = 1;
    setsockopt(lfd, SOL_SOCKET, SO_REUSEADDR, &on, sizeof on);
    struct sockaddr_in addr = {.sin_family = AF_INET, .sin_port = htons(9000)};
    inet_pton(AF_INET, "127.0.0.1", &addr.sin_addr);
    bind(lfd, (struct sockaddr *)&addr, sizeof addr);
    listen(lfd, 1024);

    int ep = epoll_create1(0);                           /* the kernel's interest list */
    struct epoll_event ev = {.events = EPOLLIN, .data.fd = lfd};
    epoll_ctl(ep, EPOLL_CTL_ADD, lfd, &ev);              /* register ONCE, not on every wait */

    struct epoll_event ready[64];
    for (;;) {
        int n = epoll_wait(ep, ready, 64, -1);           /* returns ONLY the fds that are ready */
        for (int i = 0; i < n; i++) {
            int fd = ready[i].data.fd;
            if (fd == lfd) {
                int c;
                while ((c = accept4(lfd, NULL, NULL, SOCK_NONBLOCK)) >= 0) {
                    struct epoll_event cev = {.events = EPOLLIN, .data.fd = c};
                    epoll_ctl(ep, EPOLL_CTL_ADD, c, &cev);
                }
            } else {
                char buf[512];
                ssize_t r = read(fd, buf, sizeof buf);
                if (r <= 0) close(fd);                   /* closing also drops it from the epoll set */
                else write(fd, buf, r);
            }
        }
    }
}`;

const SELECT_C = String.raw`/* The select() version of the wait, for comparison: rebuilt and rescanned EVERY time */
fd_set rd;
FD_ZERO(&rd);
for (int fd = 0; fd <= maxfd; fd++)                  /* O(n): add every open connection */
    if (open_conn[fd]) FD_SET(fd, &rd);
select(maxfd + 1, &rd, NULL, NULL, NULL);            /* copies the set in and out of the kernel */
for (int fd = 0; fd <= maxfd; fd++)                  /* O(n) again: which ones are ready? */
    if (FD_ISSET(fd, &rd)) handle(fd);               /* and fd must be < FD_SETSIZE (1024) */`;

const LINUX_CHECK_OUT = `echo: hello from customer 1234
server: 10000 connections | VmRSS:	   14092 kB | Threads:	1 | voluntary_ctxt_switches:	2702 | nonvoluntary_ctxt_switches:	0`;

const MAPNOTES_C = String.raw`#include <fcntl.h>
#include <stdio.h>
#include <sys/mman.h>
#include <sys/resource.h>
#include <sys/stat.h>
#include <unistd.h>

static long faults(void) { struct rusage u; getrusage(RUSAGE_SELF, &u); return u.ru_minflt; }

int main(void) {
    int fd = open("notes.txt", O_RDWR);
    struct stat st;
    fstat(fd, &st);

    /* Map the file into our address space. No read() call: bytes arrive by page faults. */
    char *p = mmap(NULL, st.st_size, PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0);
    printf("mapped %lld bytes at %p\n", (long long)st.st_size, (void *)p);
    printf("first line via memory: %.8s\n", p);

    p[0] = 'B';                                  /* a plain store edits the FILE (page cache) */
    msync(p, st.st_size, MS_SYNC);               /* like fsync for a mapping */

    char buf[9] = {0};
    pread(fd, buf, 8, 0);                        /* read() sees the same page-cache page */
    printf("read() now returns:    %s\n", buf);
    munmap(p, st.st_size);

    /* Touch every page of a 64 MB file and count the page faults it causes. */
    long page = sysconf(_SC_PAGESIZE);
    int big = open("big.bin", O_RDWR | O_CREAT | O_TRUNC, 0644);
    static char mb[1 << 20];
    for (int i = 0; i < 64; i++) { mb[0] = (char)i; write(big, mb, sizeof mb); }   /* 64 MB of real data */
    char *q = mmap(NULL, 64L << 20, PROT_READ, MAP_SHARED, big, 0);
    volatile long sum = 0;
    long before = faults();
    for (long off = 0; off < (64L << 20); off += page) sum += q[off];
    printf("page size %ld: touching 64 MB caused %ld page faults (64 MB / page = %ld)\n",
           page, faults() - before, (64L << 20) / page);
    return 0;
}`;

const MAP_HEAD = ["", "p's page-table entry", "notes.txt page in the page cache", "notes.txt on disk"];

const MAPNOTES_OUT = `mapped 19 bytes at 0x1021d0000
first line via memory: buy milk
read() now returns:    Buy milk
page size 16384: touching 64 MB caused 4096 page faults (64 MB / page = 4096)`;

function IoBody() {
  return (
    <>
      <Scenario
        title="10,000 phones, one server, almost nothing happening"
        cast={[
          ["server", "one process listening on port 9000 (an echo server standing in for a chat or notification service)"],
          ["10,000 connections", "every customer's app keeps a TCP connection open, idle almost all the time"],
          ["customer 1234", "the one connection that sends a message: \"hello from customer 1234\""],
          ["kqueue / epoll", "the kernel's watch list: tells the server which connections have data"],
          ["notes.txt", "Asha's file again, this time mapped straight into memory with mmap"],
        ]}
      >
        <p>
          A notification service keeps a TCP connection open to every phone so it can push messages instantly. At any moment, 9,999 of
          10,000 connections are silent. The question of this lesson: how many threads does the server need? With one thread per
          connection, 10,000 threads sit asleep. With an event loop, one thread asks the kernel "which connections have something for
          me?" and sleeps until the answer is non-empty. We build that loop, run it with 10,000 real connections, then look at mmap, DMA,
          and the OS side of typing a URL.
        </p>
      </Scenario>

      <h2>Blocking vs non-blocking I/O</h2>
      <p>
        A <strong>blocking</strong> call doesn't return until it can do its job: <code>read()</code> on a socket with no data puts the
        thread to sleep on that socket's wait queue until bytes arrive. A <strong>non-blocking</strong> fd (set with{" "}
        <code>fcntl(fd, F_SETFL, O_NONBLOCK)</code>) returns at once with <code>-1</code> and <code>errno = EAGAIN</code> ("nothing yet,
        try later"). Non-blocking alone is useless (you'd spin asking 10,000 sockets); paired with a readiness API it is the basis of every
        high-connection server.
      </p>
      <Table
        head={["I/O model", "How the server waits", "Threads for 10,000 idle connections"]}
        rows={[
          ["Blocking, thread per connection", "each thread blocks in read() on its socket", "10,000 (plus their stacks)"],
          ["Non-blocking polling", "loop calling read() on every socket, getting EAGAIN", "1, at 100% CPU doing nothing"],
          ["I/O multiplexing (select, poll, epoll, kqueue)", "one call sleeps until any socket is ready", "1"],
          ["Async I/O (io_uring, Windows IOCP)", "submit operations, collect completions later", "1 (or a few)"],
        ]}
      />

      <h2>What a thread per connection costs</h2>
      <Points>
        <li>
          <strong>Memory:</strong> each thread reserves a stack: 8 MB virtual by default for pthreads on Linux; for Java platform threads
          1 MB on Linux x64 and 2 MB on this Mac. Only touched pages become resident, but each thread also has kernel structures.
        </li>
        <li>
          <strong>Limits:</strong> on macOS a process can't have more than 4,096 threads; our Java test died at 4,051 (<a href="#/os/java-threads">OS-6</a>). Linux limits
          come from <code>ulimit -u</code>, <code>threads-max</code> and <code>pid_max</code>.
        </li>
        <li>
          <strong>Scheduling:</strong> every wake-up is a context switch (around a microsecond of direct cost, more in cache misses:
          see <a href="#/os/process">the process lesson</a>'s ping-pong measurement). With
          10,000 threads and real traffic, the scheduler and caches thrash.
        </li>
      </Points>
      <p>
        Thread-per-connection is simple and fine for hundreds of busy connections. For 10,000 mostly idle ones (the "C10k problem"), the
        fix is to stop dedicating a thread to waiting.
      </p>

      <h2>select and poll vs epoll and kqueue</h2>
      <p>
        <strong>select</strong> (1983) and <strong>poll</strong> take the whole list of fds you care about on <em>every</em> call; the
        kernel checks each one, and you scan the result to see which are ready:
      </p>
      <Code id="select" file="select loop (sketch)" code={SELECT_C} />
      <p>
        select can't even hold our 10,000 connections: its bitmap stops at fd 1023. <code>poll</code> takes an array instead, so it
        can, but each wait still checks all 10,000 sockets to find customer 1234's one. <strong>epoll</strong> (Linux) and{" "}
        <strong>kqueue</strong> (macOS, BSD) split the job in two. You register each fd <em>once</em> (<code>epoll_ctl</code>, or
        kevent with <code>EV_ADD</code>), and the kernel keeps that set, the <strong>interest list</strong>. Every socket already has a{" "}
        <em>wait queue</em>: the list of who to wake when data arrives (that is how a blocking <code>read</code> sleeps). epoll puts a
        small callback on each registered socket's wait queue; when a packet arrives, the callback appends that fd to a{" "}
        <strong>ready list</strong>. <code>epoll_wait</code> just hands you the ready list: cost proportional to the number of ready
        fds, not the number of connections.
      </p>
      <Rows
        title="One wait call while only customer 1234 has sent data (10,000 connections)"
        head={["", "poll", "epoll / kqueue"]}
        rows={[
          ["you pass in", "an array of 10,000 struct pollfd (8 bytes each: 80 KB copied into the kernel)", "nothing new: the fds were registered once, at accept time"],
          ["the kernel checks", "all 10,000 sockets, one by one", "only its ready list: 1 entry"],
          ["you get back", "all 10,000 entries; you scan them for revents ≠ 0", "1 event: customer 1234's fd"],
          ["work per wait", "O(10,000)", "O(1)"],
        ]}
        hl={[2]}
        note="sizeof(struct pollfd) = 8 checked with clang on macOS; select's fd_set is a 128-byte bitmap there (1,024 bits)."
      />
      <Flow
        caption={<>Why one epoll thread can serve 10,000 idle connections: idle sockets cost nothing per wait. Only customer 1234's packet does any work. (DMA, covered below, means the network card writes the packet into RAM itself.)</>}
        chart={`flowchart TD
  NIC["packet for customer 1234 arrives<br/>NIC copies it to RAM with DMA, raises an interrupt"] --> TCP["kernel TCP stack<br/>appends bytes to socket 1234's receive buffer"]
  TCP --> CB["socket wake-up callback<br/>puts fd 1234 on epoll's ready list"]
  CB --> W["server thread was asleep in epoll_wait<br/>it wakes with exactly 1 event"]
  W --> RD["read(1234) and write(1234): echo"]
  RD --> BACK["back to epoll_wait<br/>9,999 idle sockets were never touched"]
  BACK --> W`}
      />
      <Table
        head={["", "select", "poll", "epoll (Linux)", "kqueue (BSD/macOS)"]}
        rows={[
          ["fd limit", "FD_SETSIZE (1024)", "none", "none", "none"],
          ["Cost per wait", "O(all fds), set copied in and out", "O(all fds)", "O(ready fds)", "O(ready fds)"],
          ["Kernel remembers the list", "✗", "✗", "✓", "✓"],
          ["Edge-triggered mode", "✗", "✗", "✓ EPOLLET", "✓ EV_CLEAR"],
          ["Also watches files, signals, timers, processes", "✗", "✗", "via timerfd, signalfd", "✓ built in"],
          ["Portable", "✓ everywhere", "✓ POSIX", "Linux only", "BSD, macOS"],
        ]}
      />
      <Exercise
        title="Work it out: poll vs epoll per second"
        hint={<>poll: every call passes and checks every fd. epoll: every call only returns the ready ones.</>}
        solution={
          <>
            <p>
              <strong>poll:</strong> 20,000 fds checked × 2,000 calls = <strong>40,000,000 fd checks per second</strong>, and 20,000 × 8
              bytes = 160 KB copied into the kernel per call, × 2,000 = <strong>320 MB/s</strong> of copying, all to find 10 events per
              call.
            </p>
            <p>
              <strong>epoll:</strong> 10 ready fds × 2,000 calls = <strong>20,000 events per second</strong>, with nothing re-registered.
              The idle 19,990 connections cost nothing per call.
            </p>
          </>
        }
      >
        <p>
          A chat server holds <strong>20,000</strong> connections. It calls its wait function <strong>2,000 times per second</strong>, and
          each time about <strong>10</strong> connections have data. A <code>struct pollfd</code> is 8 bytes. Roughly how much work per
          second does the waiting cost with <code>poll</code> versus <code>epoll</code>?
        </p>
      </Exercise>
      <Callout kind="tip" title="Level-triggered vs edge-triggered">
        <p>
          <strong>Level-triggered</strong> (the default): epoll keeps reporting fd 1234 as long as unread data remains. Forgiving: read a
          bit, come back, it's still listed. <strong>Edge-triggered</strong> (<code>EPOLLET</code>): reported once, when new data
          arrives. Fewer wake-ups, but you must keep reading until <code>EAGAIN</code>, or the leftover bytes sit there with no further
          notification.
        </p>
      </Callout>

      <h2>The event loop, running</h2>
      <p>
        An <strong>event loop</strong> is one thread that repeats: wait for readiness, handle each ready fd briefly without blocking, go
        back to waiting. Here it is with kqueue on macOS. Step through one cycle:
      </p>
      <Stepper
        code="kq"
        after={<Code id="kq" file="kqecho.c" code={KQECHO_C} hl="19-22,27" />}
      >
        <Step line="19-22" caption={<>Create the kqueue (the interest list) and register the listening socket for read-readiness ("a new connection is waiting").</>}>
          <Rows head={["watched fds", "ready list", "server thread"]} rows={[["lfd (port 9000)", "—", "setting up"]]} />
        </Step>
        <Step line={27} caption={<><code>kevent(...)</code> with an empty change list: <b>sleep until something is ready</b>. The thread uses no CPU while it waits.</>}>
          <Rows head={["watched fds", "ready list", "server thread"]} rows={[["lfd", "—", "asleep in kevent"]]} />
        </Step>
        <Step line="30-36" caption={<>10,000 clients connect. lfd becomes ready; the loop <code>accept</code>s until it would block, makes each new socket non-blocking and registers it.</>}>
          <Rows head={["watched fds", "ready list", "server thread"]} rows={[["lfd + 10,000 client sockets", "lfd", "accepting"]]} />
        </Step>
        <Step line={27} caption={<>All 10,000 are idle. The thread is back asleep. Watching them costs kernel memory per socket, but zero work per loop.</>}>
          <Rows head={["watched fds", "ready list", "server thread"]} rows={[["lfd + 10,000", "—", "asleep in kevent"]]} />
        </Step>
        <Step line="38-42" caption={<>Customer 1234 sends "hello from customer 1234". Only that fd appears in <code>ready</code>; <code>read</code> gets the bytes, <code>write</code> echoes them back. Neither blocks: data is already there.</>}>
          <Rows head={["watched fds", "ready list", "server thread"]} rows={[["lfd + 10,000", "fd of customer 1234", "read + write"]]} hl={[1]} />
        </Step>
        <Step line={41} caption={<>When a client disconnects, its fd turns readable and <code>read</code> returns 0 (EOF). <code>close</code> frees it and removes it from the kqueue.</>}>
          <Rows head={["watched fds", "ready list", "server thread"]} rows={[["lfd + 9,999", "a closing fd", "close"]]} />
        </Step>
      </Stepper>
      <p>We ran it with a Python client that opens 10,000 connections and then uses only one of them:</p>
      <Code id="idle" file="idle_clients.py" code={IDLE_PY} />
      <Code id="kqrun" file="Terminal" code={KQ_RUN} output={KQ_OUT}
        note="Real run on macOS. One thread held 10,000 connections (10,008 open files = 10,000 sockets + listening socket + kqueue + stdio and the binary) in 1.6 MB of resident memory, and answered customer 1234 in 32 microseconds. Kernel socket buffers are not counted in RSS." />
      <Callout kind="trap" title="Trap: TIME_WAIT ate our ports">
        <p>
          The first time we re-ran the test straight after a previous run, the client failed after a few thousand connections with{" "}
          <code>OSError: [Errno 49] Can't assign requested address</code>. The side that closes a TCP connection first keeps it in{" "}
          <code>TIME_WAIT</code> for 2 × MSL (30 s on macOS, 60 s on Linux); 10,000 closed connections had used up most of the 16,384
          ephemeral client ports. <a href="#/os/linux-backend">Tier 2's Linux lesson</a> covers this properly.
        </p>
      </Callout>

      <h3>The Linux version: epoll</h3>
      <Code id="epoll" file="epoll_echo.c (Linux)" code={EPOLL_C} hl="18-20,24"
        note="Linux only. Not compiled or run here (macOS has no epoll); its syntax was checked against stub headers. The structure is line-for-line the kqueue loop: epoll_create1 = kqueue(), epoll_ctl = kevent with EV_ADD, epoll_wait = kevent with an output list." />
      <Deep title="Checked on a real Linux kernel">
      <p>
        To check the claim on a real Linux kernel, the same one-thread loop written with Python's <code>select.epoll</code> ran inside a
        Linux container, held 10,000 connections and reported its own <code>/proc/self/status</code>:
      </p>
      <Code id="linuxcheck" file="Terminal (Linux container, Python select.epoll)" code={`$ python3 epoll_check.py`} output={LINUX_CHECK_OUT}
        note="Real, Linux container on Docker Desktop. Threads: 1 with 10,000 connections. VmRSS is higher than the C version because it is a Python process." />
      </Deep>
      <Callout kind="modern" title="Who runs an event loop">
        <p>
          nginx (one event loop per worker process), Redis (a single-threaded loop, <code>ae</code>, on epoll or kqueue), Node.js (libuv),
          Netty, and Java NIO's <code>Selector</code> (<code>EPollSelectorImpl</code> on Linux, <code>KQueueSelectorImpl</code> on macOS).
          Java virtual threads let you write blocking code, but underneath the JDK parks the virtual thread and registers the socket with
          an epoll/kqueue poller. Newest: <strong>io_uring</strong> (Linux 5.1+) shares submission and completion rings with the kernel, so
          even the read itself becomes asynchronous and many operations need no system call.
        </p>
      </Callout>

      <Exercise
        title="Write it: the same echo server with poll()"
        hint={<>Keep a <code>struct pollfd</code> array: slot 0 is the listening socket. After <code>poll</code> returns, scan every slot for <code>revents</code>. When a client closes, move the last slot into the hole.</>}
        solution={
          <Code id="pollecho" file="pollecho.c (solution)" code={String.raw`#include <arpa/inet.h>
#include <fcntl.h>
#include <poll.h>
#include <stdio.h>
#include <sys/socket.h>
#include <unistd.h>

#define MAX 20000
struct pollfd fds[MAX];                       /* fds[0] = listening socket */
int nfds = 1;

int main(void) {
    int lfd = socket(AF_INET, SOCK_STREAM, 0), on = 1;
    setsockopt(lfd, SOL_SOCKET, SO_REUSEADDR, &on, sizeof on);
    struct sockaddr_in a = {.sin_family = AF_INET, .sin_port = htons(9000)};
    inet_pton(AF_INET, "127.0.0.1", &a.sin_addr);
    bind(lfd, (struct sockaddr *)&a, sizeof a);
    listen(lfd, 1024);
    fds[0] = (struct pollfd){.fd = lfd, .events = POLLIN};

    for (;;) {
        poll(fds, nfds, -1);                  /* the WHOLE array goes in, every time */
        if (fds[0].revents & POLLIN) {        /* new connection */
            int c = accept(lfd, NULL, NULL);
            if (c >= 0 && nfds < MAX) fds[nfds++] = (struct pollfd){.fd = c, .events = POLLIN};
        }
        for (int i = 1; i < nfds; i++) {      /* scan all of them for revents */
            if (!(fds[i].revents & (POLLIN | POLLHUP))) continue;
            char buf[512];
            ssize_t r = read(fds[i].fd, buf, sizeof buf);
            if (r <= 0) { close(fds[i].fd); fds[i--] = fds[--nfds]; }  /* move last into the hole */
            else write(fds[i].fd, buf, r);
        }
    }
}`}
            output={`$ ./pollecho &
$ python3 -c "import socket; s=socket.create_connection(('127.0.0.1',9000)); s.sendall(b'hello from customer 1234\\n'); print(s.recv(100).decode().strip())"
hello from customer 1234`}
            note="Compiled with clang and run on macOS. Compare with kqecho.c: the whole array goes into the kernel on every poll call, and the loop scans every slot to find the ready ones. That is the O(n) cost from the table above." />
        }
      >
        <p>
          Rewrite <code>kqecho.c</code> using <code>poll()</code> instead of kqueue: one thread, port 9000, echo back whatever each client
          sends, close clients that disconnect. Test it with one Python client sending "hello from customer 1234".
        </p>
      </Exercise>

      <h2>mmap: a file mapped into memory</h2>
      <p>
        <code>mmap</code> asks the kernel to make a range of your <em>virtual address space</em> refer to a file. No bytes are copied up
        front. The first time you touch a page, the CPU takes a <strong>page fault</strong>; the kernel finds (or reads) that file page in
        the page cache and maps the <em>same physical page</em> into your page table. With <code>MAP_SHARED</code>, a store to that memory
        modifies the cached file page, exactly what <code>read()</code> and other processes see.
      </p>
      <Stepper
        code="map"
        after={
          <Code id="map" file="mapnotes.c" code={MAPNOTES_C} hl="16,20-21,24" output={MAPNOTES_OUT}
            note="Real run on macOS. Apple Silicon uses 16 KB pages, so 64 MB = 4,096 pages = 4,096 page faults on first touch. In your Ubuntu VM (4 KB pages) the file is 16,384 pages, but Linux usually counts fewer faults than pages here: for file pages already in the page cache it maps several neighbours per fault ('fault-around'). notes.txt held 'buy milk / call Ravi' (19 bytes)." />
        }
      >
        <Step line={16} caption={<><code>mmap</code> only records "addresses p to p + 18 are notes.txt bytes 0 to 18": a new region in the address space, like the regions in <a href="#/os/address-spaces">Address spaces</a>. No page-table entry yet, no bytes copied, no <code>read()</code>. The file's page is probably still in the page cache, since notes.c wrote it earlier (if not, step 2 reads it from disk first).</>}>
          <Rows head={MAP_HEAD} rows={[["after mmap", "none yet (not present)", "buy milk / call Ravi", "buy milk / call Ravi"]]} />
        </Step>
        <Step line={18} caption={<><code>printf</code> reads <code>p[0..7]</code>. The MMU finds no valid entry and raises a <b>page fault</b> (an exception, as in <a href="#/os/virtual-memory">Virtual memory</a>). The kernel sees the address is inside the mapping, finds notes.txt's page in the page cache, points the entry at that <em>same</em> physical page and restarts the load. It prints "buy milk".</>}>
          <Rows head={MAP_HEAD} rows={[["first touch", "points at the page-cache page", "buy milk / call Ravi", "buy milk / call Ravi"]]} hl={[1]} />
        </Step>
        <Step line={20} caption={<><code>p[0] = 'B'</code> is an ordinary store instruction, not a system call. It changes the page-cache page itself, which is now <b>dirty</b>: newer than the copy on disk.</>}>
          <Rows head={MAP_HEAD} rows={[["p[0] = 'B'", "same page", "Buy milk / call Ravi (dirty)", "buy milk / call Ravi"]]} hl={[1]} />
        </Step>
        <Step line={21} caption={<><code>msync(MS_SYNC)</code> is fsync for a mapping: write the dirty page to disk and wait. Without it, the kernel's flusher threads would write it back later, as with <code>write()</code>.</>}>
          <Rows head={MAP_HEAD} rows={[["msync", "same page", "Buy milk / call Ravi (clean)", "Buy milk / call Ravi"]]} />
        </Step>
        <Step line={24} caption={<><code>pread</code> is a normal system call: it copies 8 bytes out of the same page-cache page into <code>buf</code>, so it sees the store: "Buy milk".</>}>
          <Rows head={MAP_HEAD} rows={[["pread", "same page", "Buy milk / call Ravi", "Buy milk / call Ravi"]]} />
        </Step>
        <Step line={36} caption={<>The second half maps a 64 MB file and reads one byte from every page. Each first touch is one page fault: 64 MB / 16 KB = <b>4,096 faults</b> (output line 4). Lazy loading in action: the cost moves from <code>mmap</code> to first touch.</>}>
          <Rows head={["", "pages in big.bin", "page faults counted"]} rows={[["64 MB, 16 KB pages", "4,096", "4,096"]]} />
        </Step>
      </Stepper>
      <Flow
        caption={<>After <code>mmap</code>: Asha's notes.txt page exists once in RAM. The process's page table points at it, and <code>read()</code> copies from the same page.</>}
        chart={`flowchart LR
  VA["process address 0x1021d0000<br/>p[0] = 'B'"] --> PT["page table entry<br/>(filled at first page fault)"]
  PT --> PC["page cache page<br/>notes.txt bytes 0 to 16383"]
  RD["pread(fd, buf, 8, 0)"] -- "copies from" --> PC
  PC -- "msync / writeback" --> DISK["notes.txt on disk"]`}
      />
      <Compare>
        <Side kind="good" title="Why use mmap">
          <Points>
            <li>No copy from kernel to user buffer; random access is just a pointer.</li>
            <li>Many processes can share one copy (shared libraries are mmapped).</li>
            <li>Simple code for read-mostly data: index files, ML models, LMDB.</li>
          </Points>
        </Side>
        <Side kind="bad" title="Why most databases avoid it">
          <Points>
            <li>The OS decides when dirty pages hit disk: it can write a page before its WAL record, breaking write-ahead logging.</li>
            <li>A page fault is a hidden blocking disk read; you can't make it async or schedule it.</li>
            <li>I/O errors arrive as a <code>SIGBUS</code> signal, not an error code; evicting a mapped page means interrupting every core to drop its cached translation (a <em>TLB shootdown</em>).</li>
            <li>MongoDB dropped its mmap engine for WiredTiger; Postgres and InnoDB manage their own buffer pools.</li>
          </Points>
        </Side>
      </Compare>

      <Exercise
        title="Predict it: MAP_PRIVATE"
        hint={<>MAP_PRIVATE is copy-on-write, the same trick <code>fork</code> uses for memory.</>}
        solution={
          <>
            <Code id="mapprivate" file="Terminal" code={`$ ./mapprivate        # first half of mapnotes.c, MAP_PRIVATE, prints memory and read()`}
              output={`memory: Buy milk
read() now returns:    buy milk
$ cat notes.txt
buy milk
call Ravi`}
              note="Real run on macOS." />
            <p>
              The store <code>p[0] = 'B'</code> causes a page fault; because the mapping is private, the kernel gives the process its{" "}
              <em>own copy</em> of the page and writes the B there. The page-cache page, which <code>pread</code> and other processes
              see, is untouched, and nothing ever reaches the file.
            </p>
          </>
        }
      >
        <p>
          In <code>mapnotes.c</code>, change <code>MAP_SHARED</code> to <code>MAP_PRIVATE</code> (and drop the <code>msync</code>). The
          program still stores <code>'B'</code> into <code>p[0]</code>. What does memory show, what does <code>pread</code> return, and
          what is in notes.txt afterwards?
        </p>
      </Exercise>

      <h2>DMA and interrupts, briefly</h2>
      <p>
        Devices are far slower than the CPU, so the CPU shouldn't babysit them. <strong>Polling</strong> (repeatedly reading a device's
        status register) wastes cycles. With <strong>interrupts</strong>, the device signals the CPU when it needs attention, and the CPU
        runs a handler (the same path as the SSD's "your block is in RAM" interrupt in{" "}
        <a href="#/os/what-is-os">What an OS does</a>). With <strong>DMA</strong> (direct memory access), the device copies data
        to or from RAM itself; the CPU only sets up the transfer and gets one interrupt at the end.
      </p>
      <Flow
        caption={<>Customer 1234's packet, from wire to socket buffer.</>}
        chart={`flowchart LR
  W["packet on the wire"] --> N["NIC writes it into a RAM ring buffer<br/>by DMA, no CPU involved"]
  N --> I["NIC raises an interrupt"]
  I --> H["kernel handler (then NAPI polling<br/>while traffic is heavy)"]
  H --> S["TCP stack: socket 1234's receive buffer<br/>wake epoll / kqueue waiters"]`}
      />
      <Deep title="When interrupts are too many: NAPI">
        <p>
          Under heavy load, an interrupt per packet would swamp the CPU, so Linux's NAPI switches to polling while packets keep coming
          (interrupt coalescing), and back to interrupts when traffic calms down.
        </p>
      </Deep>

      <h2>The OS part of "what happens when you type a URL"</h2>
      <p>Interviewers want the networking story, but the OS story underneath is where you can stand out:</p>
      <Flow
        caption={<>The browser fetching a page, seen from the kernel's side. Every arrow into Kernel is a system call; every arrow out of NIC is DMA plus an interrupt.</>}
        chart={`sequenceDiagram
  participant B as Browser thread
  participant K as Kernel
  participant N as NIC
  participant S as DNS and web server
  B->>K: read /etc/hosts and resolver config (page cache)
  B->>K: socket(UDP), sendto(DNS query)
  K->>N: queue packet, NIC sends it by DMA
  S-->>N: DNS answer arrives
  N->>K: DMA into RAM, interrupt
  K-->>B: recvfrom returns the IP address
  B->>K: socket(TCP), connect(IP, 443), non-blocking
  K->>S: SYN
  S-->>K: SYN-ACK (via NIC, DMA, interrupt)
  K-->>B: epoll says writable, so connected (kernel sent the ACK)
  B->>K: write(TLS hello, then HTTP request) into the send buffer
  S-->>K: response bytes land in the receive buffer
  K-->>B: epoll says readable, read() copies bytes to user space`}
      />

      <h2>Predict the output</h2>
      <Trap n={1} title="select with fd 1500" tag="select" q="A select() server keeps accepting; the 1,500th connection gets fd 1500 and is FD_SET into an fd_set. What happens?">
        <p>
          Undefined behaviour: <code>fd_set</code> is a fixed bitmap of <code>FD_SETSIZE</code> (1024) bits, so <code>FD_SET(1500)</code>{" "}
          writes past the end of it, corrupting memory past the fd_set. glibc's fortify checks abort the program instead. Use poll or epoll for more
          than ~1,000 connections.
        </p>
      </Trap>
      <Trap n={2} title="Edge-triggered, one read" tag="epoll" q="An EPOLLET server reads 512 bytes per event. Customer 1234 sends 2,000 bytes at once and then waits for a reply. What happens?">
        <p>
          The server reads 512 bytes and goes back to <code>epoll_wait</code>. No new data arrives, so no new edge, so no new event: 1,488
          bytes sit unread and the customer waits forever. With edge-triggered mode, read in a loop until <code>EAGAIN</code>.
        </p>
      </Trap>
      <Trap n={3} title="One slow call in the loop" tag="event loop" q="Inside the event loop, handling customer 1234 does a blocking 200 ms database query. What do the other 9,999 customers experience?">
        <p>
          Everyone waits 200 ms: there is only one thread, and it is stuck. Event loops must never block. Hand slow work to a thread pool
          (Node's libuv pool, Netty's separate executor) or make the call itself non-blocking.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="Blocking vs non-blocking I/O?">
        <Four
          d={<>A blocking call waits until it can complete; a non-blocking call returns immediately, with <code>EAGAIN</code> if it can't make progress.</>}
          m={<>Blocking <code>read</code> puts the thread on the socket's wait queue until data arrives. With <code>O_NONBLOCK</code>, the call returns at once, so you combine it with a readiness API (epoll/kqueue) that tells you when retrying will succeed.</>}
          t={<>Blocking code is simple, one thread per connection; non-blocking + event loop scales to huge connection counts on one thread but turns your code into callbacks or state machines, and any accidental blocking call stalls everyone.</>}
          r={<>Our kqueue echo server: 1 thread, 10,000 connections, 1.6 MB RSS. Java's virtual threads give blocking-style code on top of the same non-blocking machinery.</>}
        />
      </QA>
      <QA level="mid" q="select vs poll vs epoll: why is epoll faster for many idle connections?">
        <Four
          d={<>All three wait for readiness on many fds. select uses a fixed bitmap, poll an array, epoll a kernel-side interest list plus a ready list.</>}
          m={<>select/poll pass every fd on every call and the kernel checks each: O(n) per wait, plus copying. epoll registers each fd once; a socket's wake-up callback appends it to the ready list, and <code>epoll_wait</code> returns only those: O(ready).</>}
          t={<>epoll wins with many mostly idle fds; with a handful of busy fds the difference is small, and select/poll are portable. epoll is Linux-only (kqueue is the BSD/macOS cousin); select caps at 1024 fds.</>}
          r={<>nginx, Redis, Node.js and Netty sit on epoll on Linux. On a real Linux kernel our one-thread epoll loop held 10,000 connections with <code>Threads: 1</code>.</>}
        />
      </QA>
      <QA level="mid" q="What is mmap, and why do many databases avoid it?">
        <Four
          d={<>A system call that maps a file (or anonymous memory) into a process's virtual address space.</>}
          m={<>Pages are loaded lazily by page faults from the page cache; with MAP_SHARED, stores modify the cached file pages, which are written back later or on <code>msync</code>.</>}
          t={<>No user-space copy and simple pointer access, but the OS controls eviction and flush order (dangerous for WAL), faults are hidden blocking I/O, errors come as SIGBUS, and TLB shootdowns hurt at scale.</>}
          r={<>Our test: 64 MB touched = 4,096 faults with 16 KB pages. LMDB and Kafka's index files use mmap happily; MongoDB replaced its mmap engine with WiredTiger; Postgres uses its own shared buffers.</>}
        />
      </QA>
      <QA level="adv" q="What happens in the OS when a browser fetches a URL?">
        <Four
          d={<>The OS part is the sequence of system calls, kernel buffers, device transfers and wake-ups beneath DNS, TCP, TLS and HTTP.</>}
          m={<>Read hosts/resolver files (page cache); UDP <code>socket</code> + <code>sendto</code> for DNS; TCP <code>socket</code> + non-blocking <code>connect</code> (kernel sends SYN, handles SYN-ACK); <code>write</code> copies the request into the socket send buffer; the NIC sends by DMA; replies arrive by DMA + interrupt into the receive buffer; epoll wakes the browser thread; <code>read</code> copies to user space.</>}
          t={<>Each boundary costs: system calls, copies between kernel and user (avoided by sendfile/zero-copy), interrupts (coalesced under load), and context switches (avoided by event loops).</>}
          r={<>Chrome's network service runs an event loop on epoll/kqueue; servers use <code>sendfile</code> to send static files from the page cache straight to the socket.</>}
        />
      </QA>
      <QA level="mid" q="Interrupts vs polling vs DMA?">
        <Four
          d={<>Three ways for the CPU and a device to cooperate.</>}
          m={<>Polling: the CPU repeatedly reads a status register. Interrupts: the device signals the CPU, which runs a handler. DMA: the device moves data to/from RAM itself and interrupts once when done.</>}
          t={<>Polling wastes CPU when the device is slow, but beats interrupts when events are constant (no interrupt overhead); interrupts are efficient for rare events; DMA frees the CPU from copying.</>}
          r={<>Linux NAPI switches a busy NIC from interrupts to polling and back; NVMe SSDs and NICs DMA into ring buffers; DPDK and io_uring's SQPOLL mode poll on purpose for the lowest latency.</>}
        />
      </QA>

      <Callout kind="do" title="Practice (about 3 hours)">
        <Points>
          <li>OSTEP ch 33 Event-based Concurrency (the select loop, why blocking calls are banned, asynchronous I/O, state management) and ch 36 I/O Devices (polling, interrupts, DMA).</li>
          <li>
            Build and run <code>kqecho.c</code> (macOS) or <code>epoll_echo.c</code> (Linux VM). Hold 10,000 idle connections and record the
            server's thread count and RSS (<code>ps -M</code>/<code>ps -o rss</code> on macOS; <code>/proc/&lt;pid&gt;/status</code> on
            Linux).
          </li>
          <li>Run <code>mapnotes.c</code>; then change <code>MAP_SHARED</code> to <code>MAP_PRIVATE</code> and predict what <code>pread</code> prints.</li>
          <li>Draw the "type a URL" sequence from memory, naming each system call and where DMA and interrupts happen.</li>
          <li>Tier 2 continues with Mythili's epoll key-value server lab (<a href="#/os/linux-backend">Linux for backend engineers</a>) and <a href="#/os/capstone-server">Capstone C3</a>.</li>
        </Points>
      </Callout>

      <Recap
        items={[
          <>Blocking read sleeps the thread; non-blocking returns EAGAIN. Non-blocking + a readiness API = event loop.</>,
          <>select/poll re-scan every fd per call (O(n)); epoll/kqueue keep the interest list in the kernel and return only ready fds.</>,
          <>One event-loop thread held 10,000 idle connections in 1.6 MB; idle sockets cost nothing per wait. Never block inside the loop.</>,
          <>Edge-triggered: drain until EAGAIN. Level-triggered: forgiving.</>,
          <>mmap maps page-cache pages into your address space via page faults; databases avoid it for control over flushing and I/O.</>,
          <>DMA moves data, interrupts announce it; the URL fetch is syscalls → kernel buffers → NIC DMA → interrupt → epoll wake-up → read.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can explain blocking vs non-blocking I/O and select vs epoll, including why epoll is O(ready) and select caps at 1024.</>,
          <>You ran an event-loop echo server (kqueue or epoll) with thousands of idle connections and can report its thread count and memory.</>,
          <>You can explain mmap (page faults, page cache, MAP_SHARED) and give two reasons databases avoid it.</>,
          <>You can draw the OS part of "what happens when you type a URL" as a sequence of system calls, DMA and interrupts.</>,
        ]}
      />
    </>
  );
}

export const OS_FILES: CoreLesson[] = [
  {
    id: "filesystems",
    title: "Files, inodes and crash consistency",
    module: "OS-7 · Files & I/O",
    step: "OS-7",
    tier: 1,
    lede: "Follow one open, write and fsync of /home/asha/notes.txt through file descriptors, inodes, directories, the page cache and the journal, and measure what fsync really costs.",
    Body: FilesBody,
  },
  {
    id: "disks",
    title: "Disks, RAID and disk scheduling",
    module: "OS-7 · Files & I/O",
    step: "OS-7",
    tier: 1,
    lede: "Compute how long one disk read takes, reorder a queue of requests with FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK, and see how RAID 0, 1, 5, 6 and 10 trade space for speed and safety.",
    Body: DisksBody,
  },
  {
    id: "io-events",
    title: "I/O, mmap and event-driven servers",
    module: "OS-7 · Files & I/O",
    step: "OS-7",
    tier: 1,
    lede: "Serve 10,000 mostly idle connections from one thread with kqueue/epoll, see why select doesn't scale, map a file with mmap, and tell the OS story of fetching a URL.",
    Body: IoBody,
  },
];
