import { Arrow, Box, Callout, Code, Compare, Figure, Flow, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Svg, T, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// Tier 2 · Distributed data (roadmap T-1, T-9) and the capstones (T-2, T-7).
// Postgres outputs: PostgreSQL 18.4, run on throwaway local clusters (a primary
// and a streaming replica on two ports instead of Docker). Redis 8 output from a
// local redis-server. Java: compiled and run on JDK 26. Anything not run is labelled.

/* ======================================================================
   Lesson 1: replication
   ====================================================================== */

const REP_LOCAL = `# The primary is a normal PG18 server (wal_level = replica and max_wal_senders = 10 are defaults).
# 1. Clone it. -R writes standby.signal + primary_conninfo, so the copy starts as a replica.
pg_basebackup -h localhost -p 5531 -U postgres -D ./replica -X stream -c fast -R
# 2. Give the replica its own port, and fake 3 seconds of lag so we can see it.
cat >> replica/postgresql.conf <<EOF
port = 5533
recovery_min_apply_delay = '3s'
EOF
pg_ctl -D ./replica -l replica.log start
# 3. On the primary:
psql -p 5531 -x -c "SELECT application_name, state, sync_state, sent_lsn, replay_lsn, write_lag, replay_lag FROM pg_stat_replication;"`;

const REP_DOCKER = `# Same lab with Docker (not run here: it needs the postgres:18 image pulled).
docker network create pgnet
docker run -d --name pg-primary --network pgnet -p 5440:5432 \\
  -e POSTGRES_PASSWORD=secret postgres:18
docker exec pg-primary psql -U postgres -c "CREATE ROLE repl WITH REPLICATION LOGIN PASSWORD 'replpass';"
docker exec pg-primary bash -c 'echo "host replication repl all scram-sha-256" >> "$PGDATA/pg_hba.conf"'
docker exec pg-primary psql -U postgres -c "SELECT pg_reload_conf();"

docker run -d --name pg-replica --network pgnet -p 5441:5432 -e PGPASSWORD=replpass \\
  --entrypoint bash postgres:18 -c '
    mkdir -p "$PGDATA" && chown postgres "$PGDATA" && chmod 700 "$PGDATA" &&
    gosu postgres pg_basebackup -h pg-primary -U repl -D "$PGDATA" -R -X stream &&
    exec gosu postgres postgres -c recovery_min_apply_delay=3s'

psql -h localhost -p 5440 -U postgres    # primary   (password: secret)
psql -h localhost -p 5441 -U postgres    # replica`;

const REP_RYW = `-- Chirp's table, created on the primary (it replicates to the replica):
CREATE TABLE posts (id serial PRIMARY KEY, author text NOT NULL, body text NOT NULL, at timestamptz DEFAULT now());
INSERT INTO posts (author, body) VALUES ('Kabir', 'Nice weather in Pune');

-- primary (5531): Priya posts
INSERT INTO posts (author, body) VALUES ('Priya', 'Got the internship!');
-- replica (5533), immediately: Priya's app reloads her feed
SELECT author, body FROM posts ORDER BY id;
-- primary: how far behind is the replica?
SELECT sent_lsn, write_lsn, flush_lsn, replay_lsn, replay_lag FROM pg_stat_replication;
-- replica, 3.5 seconds later
SELECT author, body FROM posts ORDER BY id;`;

const QUORUM_HEAD = ["replica", "likes:post:77", "version"];

function ReplicationBody() {
  return (
    <>
      <Scenario
        title="Chirp, a small social app, gets its first read replica"
        cast={[
          ["primary (port 5531)", "the leader: the only server that accepts writes"],
          ["replica (port 5533)", "a follower that replays the primary's WAL; the app sends feed reads here"],
          ["posts", "id, author, body: the feed"],
          ["Priya", "posts 'Got the internship!' and immediately refreshes her feed"],
          ["Kabir", "scrolls the feed and refreshes a lot"],
        ]}
      >
        <p>
          Chirp's single Postgres box is busy, so the team adds a replica and points every feed read at it. Everything is faster,
          until Priya posts and her own post vanishes on refresh. This lesson builds that setup for real (two Postgres 18 servers
          on one laptop), reproduces the bug, then covers the other lag anomalies, failover and split brain, and the two other
          replication designs: multi-leader and leaderless quorums.
        </p>
      </Scenario>

      <h2>Leader-follower replication</h2>
      <p>
        <strong>Replication</strong> keeps a copy of the same data on several machines, for three reasons: <strong>availability</strong>{" "}
        (if one dies, another takes over), <strong>read scaling</strong> (spread reads over many copies) and{" "}
        <strong>latency</strong> (a copy near the user). In <strong>leader-follower</strong> (also called primary-replica)
        replication, every write goes to one leader; the leader records the change in its log and streams the log to the
        followers, which apply it in the same order. Postgres ships its <strong>WAL</strong> (the write-ahead log you met in{" "}
        <a href="#/dbms/acid-internals">How ACID is implemented</a>), the same log it uses for crash recovery: a replica is a server that is permanently "recovering". Positions in
        the WAL are <strong>LSNs</strong> (log sequence numbers, byte offsets like <code>0/52000218</code>), so "how far behind is
        the replica?" is a comparison of two LSNs.
      </p>
      <Flow
        caption={<>Chirp after adding a replica. Writes go to the primary only; the WAL stream keeps the replica in sync.</>}
        chart={`flowchart LR
  APP["Chirp app servers"] -- "INSERT post" --> P["primary :5531"]
  P -- "WAL stream" --> R["replica :5533"]
  APP -- "SELECT feed" --> R
  P -. "WAL stream" .-> R2["(more replicas)"]`}
      />

      <h2>Synchronous or asynchronous?</h2>
      <p>
        You met the basic choice in <a href="#/dbms/scale-primer">Data at scale: a primer</a>: <strong>asynchronous</strong> (COMMIT returns after the primary's own WAL flush; fast,
        but the unshipped tail is lost if the primary dies) or <strong>synchronous</strong> (COMMIT waits for a replica; nothing
        acknowledged is lost, every commit pays a round trip, and a dead sync replica stalls writes). The next level is{" "}
        <em>what exactly</em> COMMIT waits for, which Postgres lets you pick per transaction:
      </p>
      <Flow
        caption={<>Synchronous commit: Priya's COMMIT returns only after the replica confirms. With asynchronous replication, step 3 and 4 happen after the reply.</>}
        chart={`sequenceDiagram
  participant Priya
  participant P as Primary
  participant R as Replica
  Priya->>P: INSERT post, COMMIT
  P->>P: write WAL, fsync
  P->>R: ship WAL records
  R-->>P: flushed (or applied) up to LSN
  P-->>Priya: COMMIT ok`}
      />
      <Table
        head={["Postgres setting", "COMMIT waits until…", "lose acked writes if primary dies?", "read-your-writes on that replica?"]}
        rows={[
          [<code>synchronous_commit = local</code>, "primary's WAL flushed (async replication)", "yes, the unshipped tail", "no"],
          [<code>remote_write</code>, "replica received the WAL (in its OS memory)", "only if both crash", "no"],
          [<><code>on</code> (with synchronous_standby_names)</>, "replica flushed WAL to disk", "no", "no: not yet replayed"],
          [<code>remote_apply</code>, "replica replayed it: visible to queries", "no", "yes"],
        ]}
      />
      <p>
        The last three rows only differ once <code>synchronous_standby_names</code> names at least one replica. Without it (the
        default) there is no synchronous replica, and <code>remote_write</code>, <code>on</code> and <code>remote_apply</code> all
        behave like <code>local</code>: async replication.
      </p>
      <Callout kind="modern" title="What teams actually run">
        <p>
          Fully synchronous to every replica is rare: one slow replica stalls all writes. Common choices are <em>semi-synchronous</em>{" "}
          (one replica synchronous, the rest async; MySQL calls this semisync) or quorum commit (
          <code>synchronous_standby_names = 'ANY 1 (r1, r2)'</code>: any one of two must confirm). Cloud databases like Aurora
          replicate the log to 6 storage nodes and wait for 4.
        </p>
      </Callout>

      <h2>Lab: a primary and a replica on one machine</h2>
      <p>
        The roadmap lab uses Docker. We ran the same thing with two local Postgres 18 servers, which is identical in behaviour.
        The Docker version is below for you to run.
      </p>
      <Code
        id="rep-local"
        file="Terminal"
        code={REP_LOCAL}
        output={`-[ RECORD 1 ]----+----------------
application_name | walreceiver
state            | streaming
sync_state       | async
sent_lsn         | 0/52000000
replay_lsn       | 0/52000000
write_lag        | 00:00:00.000047
replay_lag       | 00:00:00.000047`}
note="state = streaming, sync_state = async. sent_lsn is the WAL position (LSN) the primary has sent; replay_lsn how far the replica has applied. Writing to the replica fails: ERROR: cannot execute INSERT in a read-only transaction."
      />
      <Code id="rep-docker" file="docker-lab.sh" code={REP_DOCKER} note="Instructions only: image pulls need your permission, so this was not run. $PGDATA is the image's own data-directory variable, which keeps the commands correct even if the image changes its default path." />

      <h2>What exactly gets shipped: three kinds of replication log</h2>
      <Table
        head={["method", "what travels", "good", "bad", "examples"]}
        rows={[
          ["statement-based", "the SQL text: INSERT INTO posts …", "tiny log", "non-deterministic statements (now(), random(), sequence order, triggers) can give different results on the replica", "early MySQL, old VoltDB"],
          ["physical / WAL shipping", "the byte-level page changes from the WAL", "exact copy of the whole cluster, simple, fast", "same major version and platform only; replicas are read-only; all-or-nothing (every database, every table)", "Postgres streaming replication (this lab), Aurora's storage"],
          ["logical (row-based)", "row changes per table: 'insert row (2, Priya, …) into posts'", "works across major versions; pick tables; the subscriber is a normal writable database; feeds other systems (change data capture, CDC)", "DDL is not replicated; conflicts on a writable subscriber are your problem", "Postgres logical replication, MySQL row-based binlog, Debezium"],
        ]}
      />
      <p>
        Postgres logical replication in four statements, run between our primary and a second fresh PG18 server (port 5534) after
        setting <code>wal_level = logical</code> on the primary:
      </p>
      <Code
        id="rep-logical"
        file="logical.sql"
        code={`-- publisher (5531):
CREATE TABLE posts (id serial PRIMARY KEY, author text NOT NULL, body text NOT NULL);
INSERT INTO posts (author, body) VALUES ('Kabir', 'Nice weather in Pune');
CREATE PUBLICATION feed_pub FOR TABLE posts;
-- subscriber (5534): its own table, with an extra column only it has
CREATE TABLE posts (id int PRIMARY KEY, author text NOT NULL, body text NOT NULL, likes int NOT NULL DEFAULT 0);
CREATE SUBSCRIPTION feed_sub CONNECTION 'host=localhost port=5531 dbname=lr user=postgres' PUBLICATION feed_pub;
-- publisher: INSERT INTO posts (author, body) VALUES ('Priya', 'Got the internship!');
-- subscriber:
SELECT * FROM posts ORDER BY id;
UPDATE posts SET likes = 12 WHERE id = 2;`}
        output={`NOTICE:  created replication slot "feed_sub" on publisher
CREATE SUBSCRIPTION

 id | author |         body         | likes
----+--------+----------------------+-------
  1 | Kabir  | Nice weather in Pune |     0
  2 | Priya  | Got the internship!  |     0

UPDATE 1`}
        note="Real run. The existing row was copied, the new one streamed, and the subscriber accepted a write, which a physical replica refuses. The publisher keeps a logical replication slot until DROP SUBSCRIPTION; a forgotten slot retains WAL forever and fills the disk."
      />

      <h2>Replication lag anomaly 1: reading your own writes</h2>
      <p>
        With async replication the replica is always a little behind: usually milliseconds, sometimes seconds or minutes (a big
        batch job, a slow disk, a network blip). That <strong>replication lag</strong> breaks guarantees users take for granted.
        The first: <strong>read-your-writes</strong> (read-after-write consistency): after I save something, I must see it. You
        saw this as a diagram in <a href="#/dbms/scale-primer">Data at scale: a primer</a>; here it is for real:
      </p>
      <Code
        id="rep-ryw"
        file="read_your_writes.sql"
        code={REP_RYW}
        output={`-- primary
INSERT 0 1
-- replica, immediately
 author |         body
--------+----------------------
 Kabir  | Nice weather in Pune

-[ RECORD 1 ]---------------
sent_lsn   | 0/52000218
write_lsn  | 0/52000218
flush_lsn  | 0/52000218
replay_lsn | 0/52000000
replay_lag | 00:00:00.016935

-- replica, 3.5 s later
 author |         body
--------+----------------------
 Kabir  | Nice weather in Pune
 Priya  | Got the internship!`}
        note="Real run. The replica had received and flushed Priya's WAL (flush_lsn 0/52000218) but not replayed it yet (replay_lsn 0/52000000), so her post was invisible for about 3 seconds."
      />
      <Flow
        caption={<>The same bug as a timeline.</>}
        chart={`sequenceDiagram
  participant Priya
  participant P as Primary
  participant R as Replica
  Priya->>P: INSERT Got the internship!
  P-->>Priya: COMMIT ok
  P->>R: WAL records (arrive, not yet replayed)
  Priya->>R: reload feed
  R-->>Priya: only Kabir's post. Where is mine?
  R->>R: replay WAL (3 s later)
  Priya->>R: reload again
  R-->>Priya: both posts`}
      />
      <p>
        The fixes from the primer (read the user's own data from the primary for a few seconds after a write; or wait for
        replay) become concrete here: after the write the app keeps <code>pg_current_wal_lsn()</code> (here{" "}
        <code>0/52000218</code>), and a replica may serve that user only once its <code>pg_last_wal_replay_lsn()</code> has
        reached it; until then, read from the primary. For one critical transaction, <code>SET synchronous_commit =
        remote_apply</code> makes COMMIT itself wait for replay.
      </p>

      <h2>Anomaly 2: monotonic reads</h2>
      <p>
        With two replicas behind a load balancer, Kabir's first refresh hits replica 1 (up to date) and shows Priya's post; his
        second refresh hits replica 2 (lagging) and the post <em>disappears</em>. Time seems to go backwards. <strong>Monotonic
        reads</strong> promises a user never sees older data after having seen newer data.
      </p>
      <Flow
        caption={<>Kabir moves backwards in time. Fix: make each user stick to one replica (route by hash of user id), so his view only moves forward.</>}
        chart={`sequenceDiagram
  participant K as Kabir
  participant R1 as Replica 1 (lag 0 s)
  participant R2 as Replica 2 (lag 5 s)
  K->>R1: refresh feed
  R1-->>K: Priya: Got the internship!
  K->>R2: refresh again
  R2-->>K: (no Priya post)
  Note over K: the post vanished`}
      />

      <h2>Anomaly 3: consistent prefix reads</h2>
      <p>
        Priya asks "Who's coming for chai?" and Kabir replies "Me!". If the question and the answer are stored on different
        partitions that replicate at different speeds, a third user can see Kabir's reply <em>before</em> Priya's question.{" "}
        <strong>Consistent prefix reads</strong>: if writes happen in an order, readers see them in that order.
      </p>
      <Flow
        caption={<>The reply overtakes the question. Fix: keep causally related writes (a thread's messages) on the same partition, or track causal dependencies.</>}
        chart={`sequenceDiagram
  participant Priya
  participant Kabir
  participant S1 as Partition 1 (slow)
  participant S2 as Partition 2 (fast)
  participant Meera
  Priya->>S1: Who's coming for chai?
  Kabir->>S2: Me!
  S2-->>Meera: Me!
  S1-->>Meera: Who's coming for chai?
  Note over Meera: answer before question`}
      />

      <h2>Failover and split brain</h2>
      <p>
        When the primary dies, a replica must take over: <strong>failover</strong>. Steps: (1) detect the failure, usually by a
        timeout (too short → needless failovers; too long → long outages); (2) choose the replica with the most WAL; (3) promote
        it; (4) point clients at it; (5) make sure the old primary can never accept writes again (<strong>fencing</strong>, for
        example <strong>STONITH</strong>, "shoot the other node in the head": power it off or cut its network through a management
        interface).
        Skipping step 5 gives <strong>split brain</strong>: two primaries both accepting writes. We forced it for real by
        promoting the replica while the old primary kept running:
      </p>
      <Code
        id="rep-split"
        file="split_brain.sql"
        code={`-- on the replica (5533):
SELECT pg_promote();
SELECT pg_is_in_recovery();
-- old primary (5531), still running:
INSERT INTO posts (author, body) VALUES ('Kabir', 'Anyone up for chai?') RETURNING id, author, body;
-- promoted replica (5533):
INSERT INTO posts (author, body) VALUES ('Priya', 'Joining Monday') RETURNING id, author, body;`}
        output={` pg_promote
------------
 t

 pg_is_in_recovery
-------------------
 f

-- old primary
 id | author |        body
----+--------+---------------------
  3 | Kabir  | Anyone up for chai?

-- promoted replica
 id | author |      body
----+--------+----------------
 35 | Priya  | Joining Monday`}
        note="Replica log: 'received promote request', 'selected new timeline ID: 2' (a timeline is a numbered branch of WAL history; a promoted server starts a new one so its WAL can never be confused with the old primary's). Both servers accepted writes; neither knows about the other's post. Notice id 35: sequences are WAL-logged 32 values ahead, so a promoted replica skips numbers. Never rely on serial ids being gap-free."
      />
      <Flow
        caption={<>Why automatic failover needs a referee. The old primary was only cut off, not dead, and keeps taking writes.</>}
        chart={`sequenceDiagram
  participant App as App (Mumbai)
  participant P as Old primary
  participant R as Replica
  participant M as Monitor
  Note over P,R: network between P and M breaks
  M->>R: P missed heartbeats, promote!
  R->>R: becomes primary, timeline 2
  App->>P: INSERT Kabir post (accepted)
  App->>R: INSERT Priya post (accepted)
  Note over P,R: two diverging histories
  M->>P: fence: STONITH / revoke its lease
`}
      />
      <Callout kind="modern" title="How production Postgres fails over">
        <p>
          Tools like <strong>Patroni</strong> keep the "who is leader" record in a consensus store (etcd, Consul, ZooKeeper; see{" "}
          <a href="#/dbms/consistency">Consistency, CAP and consensus</a>). A primary that can't renew its leader lease in etcd demotes itself, and the new leader is elected only
          by a majority, so two primaries can't both hold the lease. Writes acknowledged by the old primary but not yet shipped
          are still lost with async replication; that window is your <strong>RPO</strong> (recovery point objective: how much
          recent data the business accepts losing in a failure, e.g. "at most 5 seconds").
        </p>
      </Callout>

      <h2>Multi-leader replication</h2>
      <p>
        Each data center (say Mumbai and Chennai) has its own leader that accepts writes and replicates to the other. Writes are
        local and fast, and each site survives the other's outage. The price: <strong>write conflicts</strong>. Priya edits her bio
        to "Intern @ Pune" in Mumbai while, on her laptop in Chennai, an older tab saves "Student". Both leaders accept. When they
        exchange changes, someone must decide:
      </p>
      <Points>
        <li><strong>Last write wins (LWW)</strong>: keep the write with the highest timestamp. Simple, and silently throws the other away (clocks lie, see <a href="#/dbms/consistency">Consistency, CAP and consensus</a>).</li>
        <li><strong>Merge</strong>: application code or a UI asks the user.</li>
        <li><strong>CRDTs</strong>: data types designed so concurrent updates always merge (counters, sets, text). Used by collaborative editors and offline-first apps.</li>
      </Points>
      <Flow
        caption={<>Priya's two edits, accepted by two leaders. Each leader was right to say "ok"; the conflict only appears when they swap changes.</>}
        chart={`sequenceDiagram
  participant T1 as Priya (Mumbai tab)
  participant M as Mumbai leader
  participant C as Chennai leader
  participant T2 as Priya (old Chennai tab)
  T1->>M: bio = Intern @ Pune
  M-->>T1: ok
  T2->>C: bio = Student
  C-->>T2: ok
  M->>C: replicate: Intern @ Pune
  C->>M: replicate: Student
  Note over M,C: conflict: which bio wins? (LWW, merge or CRDT)`}
      />
      <p>Multi-leader is also what an offline phone app is: every device is a leader that syncs later (calendars, notes).</p>

      <h2>Leaderless replication and quorums</h2>
      <p>
        Dynamo-style stores (Cassandra, Riak, DynamoDB's ancestry) have no leader. The client (or a coordinator node) sends each
        write to all <strong>n</strong> replicas and calls it successful once <strong>w</strong> acknowledge; it reads from{" "}
        <strong>r</strong> replicas and keeps the value with the newest version. If <strong>w + r &gt; n</strong>, the set of
        replicas you read from always overlaps the set that took the latest write, so at least one of them has it.
      </p>
      <Stepper code="rep-q" after={<Code id="rep-q" file="quorum.txt" code={`n = 3 replicas: A, B, C      key: likes:post:77 (Priya's post)
write v7 = 42 likes with w = 2   (C is down)
read with r = 2 from B and C      (C is back, still old)
read repair: send v7 to C
counter-example: w = 1, r = 1     (1 + 1 = 2, not > 3)`} />}>
        <Step line={1} caption={<>All three replicas agree: version 6, 41 likes.</>}>
          <Rows head={QUORUM_HEAD} rows={[["A", 41, "v6"], ["B", 41, "v6"], ["C", 41, "v6"]]} />
        </Step>
        <Step line={2} caption={<>Kabir likes the post. The write (v7 = 42) goes to all three; C is down. A and B acknowledge: 2 ≥ w = 2, so the write <b>succeeds</b> even with a node down.</>}>
          <Rows head={QUORUM_HEAD} rows={[["A", 42, "v7 ✓ ack"], ["B", 42, "v7 ✓ ack"], ["C", "41 (down)", "v6"]]} hl={[1, 2]} dim={[3]} />
        </Step>
        <Step line={3} caption={<>C comes back with stale data. A read with r = 2 happens to ask B and C. It gets v7 = 42 from B and v6 = 41 from C, and returns the newest: <b>42</b>. Because 2 + 2 &gt; 3, at least one of the two must have had v7.</>}>
          <Rows head={QUORUM_HEAD} rows={[["A", 42, "v7 (not asked)"], ["B", 42, "v7 → returned"], ["C", 41, "v6 → ignored, older"]]} hl={[2]} />
        </Step>
        <Step line={4} caption={<><b>Read repair</b>: the reader noticed C was behind and writes v7 to it. (A background <em>anti-entropy</em> process also compares replicas using Merkle trees: trees of hashes that let two replicas find which key ranges differ without comparing every key.)</>}>
          <Rows head={QUORUM_HEAD} rows={[["A", 42, "v7"], ["B", 42, "v7"], ["C", 42, "v7 (repaired)"]]} hl={[3]} />
        </Step>
        <Step line={5} caption={<>Start again from v6 = 41 on all three replicas, now with <b>w = 1, r = 1</b>: the write v7 is acknowledged by A alone; a read that asks only C returns <b>41</b>, a stale value. 1 + 1 = 2 is not &gt; 3, so the read and write sets need not overlap.</>}>
          <Rows head={QUORUM_HEAD} rows={[["A", 42, "v7 (write ack)"], ["B", 41, "v6"], ["C", 41, "v6 → read: stale!"]]} hl={[3]} />
        </Step>
      </Stepper>
      <Table
        head={["n, w, r", "w + r > n?", "writes survive", "reads survive", "use when"]}
        rows={[
          ["3, 2, 2", "4 > 3 ✓", "1 node down", "1 node down", "the usual balanced choice"],
          ["3, 3, 1", "4 > 3 ✓", "no node down", "2 nodes down", "read-heavy, writes rare"],
          ["3, 1, 3", "4 > 3 ✓", "2 nodes down", "no node down", "write-heavy, reads rare"],
          ["5, 3, 3", "6 > 5 ✓", "2 nodes down", "2 nodes down", "more fault tolerance"],
          ["3, 1, 1", "2 > 3 ✗", "2 nodes down", "2 nodes down", "speed over freshness (eventual consistency)"],
        ]}
      />
      <Callout kind="warn" title="w + r > n is not a guarantee of strong consistency">
        <p>
          Edge cases still return stale data: two concurrent writes (which is "newer"?), a write that succeeded on fewer than w
          nodes and was reported failed but not rolled back, a node restored from an old backup, and <strong>sloppy quorums</strong>{" "}
          (during a partition, writes go to any w reachable nodes, with <em>hinted handoff</em> later). Quorums make staleness
          unlikely, not impossible; they don't give <strong>linearizability</strong> (the guarantee that the system behaves like
          one single copy, so a finished write is seen by every later read; defined properly in{" "}
          <a href="#/dbms/consistency">Consistency, CAP and consensus</a>).
        </p>
      </Callout>

      <h2>Predict the output</h2>
      <Trap n={1} title="Async failover" tag="durability" q={<>Async replication. <code>pg_stat_replication</code> shows <code>replay_lag</code> 2 s but <code>write_lag</code> 5 ms. Priya's post commits, the primary's disk dies 1 s later, the replica is promoted. Is her post there? And if <code>write_lag</code> had been 2 s?</>}>
        <p>
          First case: <strong>probably yes</strong>. Replay lag isn't loss: the WAL had reached the replica within ~5 ms, and
          promotion replays everything received before accepting writes (in our lab, Priya's WAL was flushed on the replica while
          replay_lsn lagged). Second case: <strong>probably lost</strong>: the record was still unsent or in flight when the primary
          died. Only synchronous replication (at least <code>remote_write</code> with <code>synchronous_standby_names</code>)
          guarantees it.
        </p>
      </Trap>
      <Trap n={2} title="Quorum arithmetic" tag="quorum" q="n = 5. You need reads and writes to keep working with 2 nodes down and reads always to see the latest acknowledged write. Choose w and r.">
        <p>
          With 2 down, at most 3 nodes answer, so w ≤ 3 and r ≤ 3; overlap needs w + r &gt; 5 → <strong>w = 3, r = 3</strong>. Any
          other pair either fails with 2 nodes down or allows w + r ≤ 5.
        </p>
      </Trap>
      <Trap n={3} title="Same user, two replicas" tag="monotonic reads" q="Chirp routes each request to a random replica. Kabir sees 12 likes on a post, then 9, then 12. Which guarantee is broken, and what's the cheapest fix?">
        <p>
          <strong>Monotonic reads.</strong> Cheapest fix: sticky routing, choose the replica by hash(user_id) so Kabir always hits
          the same one (re-routing only if it fails).
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="Synchronous vs asynchronous replication?">
        <p>
          <b>What:</b> whether the leader waits for followers before acknowledging a commit. <b>How:</b> sync waits for at least one
          follower to receive/flush/apply the log; async returns after the local flush and ships later. <b>Trade-off:</b> sync: no
          acknowledged write lost on failover, but higher latency and writes stall if the sync replica is down; async: fast, but
          loses the unshipped tail. <b>Real system:</b> Postgres <code>synchronous_commit</code> + <code>synchronous_standby_names</code>{" "}
          (e.g. ANY 1 of 2); MySQL semisync.
        </p>
      </QA>
      <QA level="mid" q="What is replication lag and what problems does it cause?">
        <p>
          <b>What:</b> the delay between a commit on the leader and its visibility on a follower. <b>How it bites:</b> read-your-writes
          (Priya's own post missing), monotonic reads (data going back in time across replicas), consistent prefix (answers before
          questions). <b>Trade-off:</b> fixes cost load on the leader (route some reads there), stickiness, or waiting for an LSN.{" "}
          <b>Real system:</b> our PG18 replica had flushed Priya's WAL but replay_lsn lagged, so her post was invisible for 3 s.
        </p>
      </QA>
      <QA level="mid" q="How does failover work, and what is split brain?">
        <p>
          <b>What:</b> promoting a follower when the leader fails; split brain is two nodes both acting as leader. <b>How:</b> detect
          by timeout, pick the most up-to-date replica, promote, redirect clients, fence the old leader (STONITH, lease expiry).{" "}
          <b>Trade-off:</b> short timeouts cause false failovers, long ones cause downtime; async replicas lose the last writes.{" "}
          <b>Real system:</b> promoting our replica with the old primary alive let both accept posts (ids 3 and 35); Patroni avoids
          it with a leader lease in etcd.
        </p>
      </QA>
      <QA level="adv" q="Explain leaderless quorums. Does w + r > n give strong consistency?">
        <p>
          <b>What:</b> writes go to n replicas and succeed after w acks; reads ask r and take the newest version. <b>How:</b> w + r
          &gt; n makes read and write sets overlap; read repair and anti-entropy heal stale replicas. <b>Trade-off:</b> high
          availability and no failover, but concurrent writes need conflict resolution and edge cases (sloppy quorums, partial
          failed writes) still return stale data, so it isn't linearizable. <b>Real system:</b> Cassandra lets you choose per query
          (ONE, QUORUM, ALL); n = 3 with QUORUM reads and writes is w = r = 2.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 8 hours)">
        <p>
          <strong>Read:</strong> DDIA 2nd edition, chapter "Replication" (leaders and followers, replication lag, multi-leader,
          leaderless). <strong>Watch:</strong> lectures 5.1 (replication) and 5.2 (quorums) of{" "}
          <a href="https://www.youtube.com/playlist?list=PLeKd45zvjcDFUEv_ohr_HdUFe97RItdiB">Kleppmann's Cambridge course</a>.
        </p>
        <p>
          <strong>Lab (roadmap T-1):</strong> run the Docker script above (or two local clusters), add a row on the primary and read
          it from the replica with <code>recovery_min_apply_delay = '3s'</code> to see the read-your-writes violation; then fix it by
          comparing <code>pg_current_wal_lsn()</code> after the write with <code>pg_last_wal_replay_lsn()</code> on the replica.
          Finally promote the replica and watch both servers accept writes.
        </p>
      </Callout>

      <Recap
        items={[
          <>Leader-follower: one writer, followers replay its log in order. Postgres streams WAL; a replica is a server in permanent recovery.</>,
          <>Sync = no acked write lost, slower, stalls if the replica is down; async = fast, loses the unshipped tail on failover.</>,
          <>Lag anomalies: read-your-writes, monotonic reads, consistent prefix. Fixes: read from leader, sticky routing, LSN tracking, same partition.</>,
          <>Failover needs fencing, or you get split brain; real setups use a consensus store for the leader lease.</>,
          <>Multi-leader and leaderless accept writes anywhere and must resolve conflicts (LWW, merge, CRDTs).</>,
          <>Quorums: w + r &gt; n makes reads see the latest write in the normal case; it still isn't linearizable.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You built a primary + replica (Docker or two local clusters) and saw <code>state = streaming</code> in <code>pg_stat_replication</code>.</>,
          <>You reproduced a read-your-writes violation and fixed it with LSN comparison or leader reads.</>,
          <>You can draw a sequence diagram for each of the three lag anomalies on a feed example.</>,
          <>Given n, you can pick w and r for a stated failure tolerance and explain w + r &gt; n and its limits.</>,
        ]}
      />
    </>
  );
}

/* ======================================================================
   Lesson 2: partitioning and sharding
   ====================================================================== */

const SH_HASH = `CREATE TABLE posts (
  user_id bigint NOT NULL,
  post_id bigint NOT NULL,
  body    text   NOT NULL,
  PRIMARY KEY (user_id, post_id)
) PARTITION BY HASH (user_id);
CREATE TABLE posts_p0 PARTITION OF posts FOR VALUES WITH (MODULUS 4, REMAINDER 0);
CREATE TABLE posts_p1 PARTITION OF posts FOR VALUES WITH (MODULUS 4, REMAINDER 1);
CREATE TABLE posts_p2 PARTITION OF posts FOR VALUES WITH (MODULUS 4, REMAINDER 2);
CREATE TABLE posts_p3 PARTITION OF posts FOR VALUES WITH (MODULUS 4, REMAINDER 3);

-- 1,000 users × 100 posts each
INSERT INTO posts
SELECT u, p, 'post ' || p || ' by user ' || u
FROM generate_series(1, 1000) u, generate_series(1, 100) p;
ANALYZE posts;

SELECT tableoid::regclass AS partition, count(*) FROM posts GROUP BY 1 ORDER BY 1;
SELECT tableoid::regclass AS partition, user_id FROM posts WHERE user_id IN (42, 7) AND post_id = 1;`;

const RING_VNODES: [string, number, number, number, number, number, string][] = [
  // name, position, dot x, dot y, label x, label y, tone
  ["A1", 10, 405, 61, 421, 42, "accent"],
  ["C1", 20, 445, 116, 471, 111, "green"],
  ["B1", 35, 429, 215, 452, 235, "blue"],
  ["D1", 45, 374, 255, 383, 285, "amber"],
  ["A2", 60, 275, 239, 259, 266, "accent"],
  ["C2", 72, 232, 171, 204, 180, "green"],
  ["B2", 85, 251, 85, 228, 73, "blue"],
  ["D2", 93, 293, 50, 281, 29, "amber"],
];
const RING_KEYS: [string, number, number, boolean][] = [
  // key, x, y, moved to D?
  ["u1", 363, 78, false],
  ["u2", 401, 105, false],
  ["u3", 415, 164, false],
  ["u4", 385, 211, true],
  ["u5", 330, 225, false],
  ["u6", 276, 191, false],
  ["u7", 265, 136, false],
  ["u8", 295, 89, true],
  ["u9", 326, 75, false],
];
const KEYS_HEAD = ["user", "hash position", "owner (A, B, C)", "owner after adding D"];

function ShardingBody() {
  return (
    <>
      <Scenario
        title="Chirp outgrows one machine"
        cast={[
          ["posts", "user_id, post_id, body: every post ever written; soon too big and too busy for one server"],
          ["posts_p0 … posts_p3", "four hash partitions of posts, split by user_id"],
          ["user 42", "a cricket star with millions of followers, about to post 50,000 times in a week"],
          ["nodes A, B, C (+ D)", "the shard servers in the consistent-hashing ring; D is the new machine"],
          ["u1 … u9", "nine users whose data we track when D joins"],
        ]}
      >
        <p>
          Replication copies the whole dataset to every node, so it can't help when the data no longer fits on one machine, or
          when one machine can't absorb the writes. The answer is to split the data: each node owns a slice. This lesson splits
          Chirp's <code>posts</code> table for real with Postgres declarative partitioning, watches partition pruning in EXPLAIN,
          sees a celebrity create a hotspot, and then works out which users move when a fourth server joins a
          consistent-hashing ring.
        </p>
      </Scenario>

      <h2>Partitioning vs sharding</h2>
      <p>
        You met both words in <a href="#/dbms/scale-primer">Data at scale: a primer</a> (ShowTime's bookings split by month,
        and shards by city). A quick recap: <strong>partitioning</strong> splits one table into pieces by a{" "}
        <strong>partition key</strong>; the pieces can live on the same server (Postgres declarative partitioning: smaller
        indexes, fast drops of old data, pruning). <strong>Sharding</strong> is partitioning where the pieces live on{" "}
        <em>different servers</em>, to scale storage and writes. Each shard is usually also replicated, so real clusters combine
        both lessons. This lesson goes deeper: hash vs range, hotspots, and moving data when servers join.
      </p>
      <Flow
        caption={<>A query for user 42's posts: a router (the app, a proxy, or the database itself) uses the partition key to pick exactly one shard.</>}
        chart={`flowchart LR
  Q["SELECT * FROM posts<br/>WHERE user_id = 42"] --> RT{"router:<br/>hash(42) → which shard?"}
  RT --> S0["shard 0"]
  RT --> S1["shard 1"]
  RT == "hash says 2" ==> S2["shard 2<br/>has user 42"]
  RT --> S3["shard 3"]`}
      />

      <h2>Range vs hash partitioning</h2>
      <Table
        head={["", "range partitioning", "hash partitioning"]}
        rows={[
          ["rule", "each partition owns a key range (Sep, Oct, Nov…)", "partition = hash(key) mod N"],
          ["range queries (user 40–45, last week)", "✓ touch one or few partitions", "✗ must ask every partition"],
          ["even spread", "✗ hotspots: all of today's writes hit the newest partition", "✓ keys scatter evenly"],
          ["typical use", "time-series, logs (drop old months cheaply)", "user data looked up by id"],
          ["real systems", "HBase, Bigtable, MongoDB ranged, Postgres RANGE", "Cassandra, DynamoDB, Postgres HASH, Citus"],
        ]}
      />

      <h2>Lab: hash partitioning in Postgres</h2>
      <Code
        id="sh-hash"
        file="partitions.sql"
        code={SH_HASH}
        output={` partition | count
-----------+-------
 posts_p0  | 25900
 posts_p1  | 23400
 posts_p2  | 27600
 posts_p3  | 23100

 partition | user_id
-----------+---------
 posts_p2  |      42
 posts_p3  |       7`}
        note="Postgres's own hash function decides: user 42 lives in posts_p2, user 7 in posts_p3. The counts are only roughly equal (259, 234, 276, 231 users): hashing spreads evenly on average, not exactly."
      />
      <p>
        <strong>Partition pruning</strong>: when the WHERE clause fixes the partition key, the planner skips every other
        partition. When it doesn't, it must scan them all (an <code>Append</code> node that runs one scan per partition and
        concatenates their rows). The scan nodes are the ones from <a href="#/dbms/explain">Reading EXPLAIN</a>:
      </p>
      <Compare>
        <Side kind="good" title="Key given: one partition">
          <Code id="sh-prune" file="psql" code={`EXPLAIN (COSTS OFF)
SELECT * FROM posts WHERE user_id = 42;`} output={`                QUERY PLAN
------------------------------------------
 Bitmap Heap Scan on posts_p2 posts
   Recheck Cond: (user_id = 42)
   ->  Bitmap Index Scan on posts_p2_pkey
         Index Cond: (user_id = 42)`} />
        </Side>
        <Side kind="bad" title="Key missing: all partitions">
          <Code id="sh-noprune" file="psql" code={`EXPLAIN (COSTS OFF)
SELECT * FROM posts WHERE post_id = 1;`} output={`             QUERY PLAN
------------------------------------
 Append
   ->  Seq Scan on posts_p0 posts_1
         Filter: (post_id = 1)
   ->  Seq Scan on posts_p1 posts_2
         Filter: (post_id = 1)
   ->  Seq Scan on posts_p2 posts_3
         Filter: (post_id = 1)
   ->  Seq Scan on posts_p3 posts_4
         Filter: (post_id = 1)`} />
        </Side>
      </Compare>
      <Code
        id="sh-range"
        file="psql"
        code={`EXPLAIN (COSTS OFF) SELECT * FROM posts WHERE user_id BETWEEN 40 AND 45;   -- hash: no pruning

CREATE TABLE posts_by_month (user_id bigint NOT NULL, posted_on date NOT NULL, body text NOT NULL)
  PARTITION BY RANGE (posted_on);
CREATE TABLE posts_2026_09 PARTITION OF posts_by_month FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');
CREATE TABLE posts_2026_10 PARTITION OF posts_by_month FOR VALUES FROM ('2026-10-01') TO ('2026-11-01');
CREATE TABLE posts_2026_11 PARTITION OF posts_by_month FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
-- (90,000 rows spread over the three months, then ANALYZE)
EXPLAIN (COSTS OFF) SELECT count(*) FROM posts_by_month WHERE posted_on >= '2026-11-20';`}
        output={`                           QUERY PLAN
-----------------------------------------------------------------
 Append
   ->  Bitmap Heap Scan on posts_p0 posts_1
         Recheck Cond: ((user_id >= 40) AND (user_id <= 45))
         ->  Bitmap Index Scan on posts_p0_pkey
               Index Cond: ((user_id >= 40) AND (user_id <= 45))
   ->  Bitmap Heap Scan on posts_p1 posts_2
   ... (same for posts_p2 and posts_p3)

                    QUERY PLAN
---------------------------------------------------
 Aggregate
   ->  Seq Scan on posts_2026_11 posts_by_month
         Filter: (posted_on >= '2026-11-20'::date)`}
        note="First plan trimmed (it repeats for p2 and p3). A range of user ids scatters over every hash partition; a date range on a RANGE-partitioned table touches only November."
      />

      <h2>Choosing a shard key, and the celebrity problem</h2>
      <p>A good shard key is:</p>
      <Points>
        <li><strong>in almost every query</strong>, so queries go to one shard (Chirp's feed and profile pages ask by user_id);</li>
        <li><strong>high-cardinality</strong> (millions of values, not "country");</li>
        <li><strong>evenly loaded</strong>: no single value gets a large share of reads or writes.</li>
      </Points>
      <p>
        The third rule breaks for celebrities. Hashing spreads <em>keys</em> evenly, but one key can still be huge. User 42 posts
        50,000 times in a week:
      </p>
      <Code
        id="sh-hot"
        file="psql"
        code={`INSERT INTO posts SELECT 42, p, 'fan post' FROM generate_series(101, 50100) p;
SELECT tableoid::regclass AS partition, count(*) FROM posts GROUP BY 1 ORDER BY 1;`}
        output={` partition | count
-----------+-------
 posts_p0  | 25900
 posts_p1  | 23400
 posts_p2  | 77600
 posts_p3  | 23100`}
        note="One user tripled partition p2. On a sharded cluster, every read and write about user 42 lands on that one server: a hotspot that adding servers does not fix."
      />
      <Points>
        <li>
          <strong>Split the hot key</strong>: for known hot users, write to <code>(42, random 0–9)</code> so posts spread over 10
          shards; reads of user 42 then ask all 10 and merge. Do this only for the few keys that need it.
        </li>
        <li>
          <strong>Treat celebrities differently</strong>: Twitter's classic design pushes normal users' posts into followers' feeds
          at write time, but merges celebrity posts into a feed at read time.
        </li>
      </Points>

      <h2>Consistent hashing with virtual nodes</h2>
      <p>
        Why not just <code>shard = hash(key) mod N</code>? Because changing N moves almost everything. Our nine users have hash
        positions 5, 15, 28, 40, 52, 66, 78, 90, 97. Going from 3 to 4 servers, only user u9 (97 mod 3 = 1 = 97 mod 4) stays put;{" "}
        <strong>8 of 9 users move</strong>, and moving data is slow and expensive.
      </p>
      <p>
        <strong>Consistent hashing</strong> puts servers and keys on the same circle of hash values (here 0–99). A key belongs to
        the first server point clockwise from it. Each server appears at several points, <strong>virtual nodes</strong>, so load
        evens out and a new server takes a little from everyone. A has points 10 and 60, B 35 and 85, C 20 and 72.
      </p>
      <Stepper code="sh-ring" after={<Code id="sh-ring" file="ring.txt" code={`ring positions 0..99, key goes to the first vnode clockwise (wrapping at 99 → 0)
vnodes:  A1 10   C1 20   B1 35   A2 60   C2 72   B2 85
users:   u1 5  u2 15  u3 28  u4 40  u5 52  u6 66  u7 78  u8 90  u9 97
add D:   D1 45   D2 93
compare: hash mod 3 → hash mod 4`} />}>
        <Step line="1-2" caption={<>Sort the virtual nodes around the ring: A1 10, C1 20, B1 35, A2 60, C2 72, B2 85. Each owns the arc that ends at it: B1 owns 21–35, A2 owns 36–60, and A1 owns 86–99 plus 0–10 (the wrap-around).</>}>
          <Rows head={["vnode", "position", "owns positions"]} rows={[["A1", 10, "86–99 and 0–10"], ["C1", 20, "11–20"], ["B1", 35, "21–35"], ["A2", 60, "36–60"], ["C2", 72, "61–72"], ["B2", 85, "73–85"]]} />
        </Step>
        <Step line="3" caption={<>Place the users. u4 at 40 walks clockwise to A2 (60); u8 at 90 wraps to A1 (10). Load: A has 5 users, B 2, C 2: with only 2 vnodes each, luck matters. Real systems use 100–256 vnodes per server.</>}>
          <Rows head={KEYS_HEAD.slice(0, 3)} rows={[["u1", 5, "A"], ["u2", 15, "C"], ["u3", 28, "B"], ["u4", 40, "A"], ["u5", 52, "A"], ["u6", 66, "C"], ["u7", 78, "B"], ["u8", 90, "A"], ["u9", 97, "A"]]} />
        </Step>
        <Step line="4" caption={<>Server D joins with vnodes at 45 and 93. D1 (45) takes the part of A2's arc from 36 to 45; D2 (93) takes 86–93 from A1. Only keys in those two small arcs change owner.</>}>
          <Rows head={KEYS_HEAD} rows={[["u1", 5, "A", "A"], ["u2", 15, "C", "C"], ["u3", 28, "B", "B"], ["u4", 40, "A", "D"], ["u5", 52, "A", "A"], ["u6", 66, "C", "C"], ["u7", 78, "B", "B"], ["u8", 90, "A", "D"], ["u9", 97, "A", "A"]]} hl={[4, 8]} />
        </Step>
        <Step line="5" caption={<><b>2 of 9 users moved</b>, both to the new server D, and the overloaded A shed exactly them (A: 5 → 3, D: 0 → 2). With mod N, 8 of 9 moved, between old servers too. On average consistent hashing moves only about 1/(N+1) of the keys.</>}>
          <Rows head={["user", "hash", "mod 3", "mod 4", "moved with mod N?", "moved with ring?"]} rows={[["u1", 5, 2, 1, "yes", "no"], ["u2", 15, 0, 3, "yes", "no"], ["u3", 28, 1, 0, "yes", "no"], ["u4", 40, 1, 0, "yes", "yes → D"], ["u5", 52, 1, 0, "yes", "no"], ["u6", 66, 0, 2, "yes", "no"], ["u7", 78, 0, 2, "yes", "no"], ["u8", 90, 0, 2, "yes", "yes → D"], ["u9", 97, 1, 1, "no", "no"]]} hl={[4, 8]} />
        </Step>
      </Stepper>
      <Figure caption={<>The ring after D joins. Coloured dots are virtual nodes (A, B, C, D); users sit inside the ring at their hash position. Red users (u4, u8) moved to D.</>}>
        <Svg w={680} h={300} label="Consistent hashing ring with virtual nodes">
          <circle cx={340} cy={150} r={110} className="sv-zone" />
          {RING_VNODES.map(([n, , x, y, lx, ly, tone]) => (
            <g key={n}>
              <circle cx={x} cy={y} r={8} className={`sv-${tone}`} />
              <T x={lx} y={ly} kind="tm">{n}</T>
            </g>
          ))}
          {RING_KEYS.map(([k, x, y, moved]) => (
            <T key={k} x={x} y={y + 4} kind={moved ? "r" : "sm"}>{k}</T>
          ))}
          <T x={340} y={146} kind="lab">RING 0–99</T>
          <T x={340} y={162} kind="sm">clockwise →</T>
          <Box x={540} y={110} w={130} h={80} label="LOAD AFTER D" sub={["A 3 · B 2", "C 2 · D 2"]} />
        </Svg>
      </Figure>

      <h2>Rebalancing strategies</h2>
      <Table
        head={["strategy", "how", "used by"]}
        rows={[
          ["fixed number of partitions", "create many more partitions than nodes (e.g. 1,024); a new node steals whole partitions; keys never re-hash", "Riak, Elasticsearch, Citus shards, Couchbase"],
          ["dynamic splitting", "a range partition splits in two when it grows past a size; halves can move", "HBase, Bigtable, MongoDB, CockroachDB"],
          ["consistent hashing + vnodes", "nodes own arcs of a hash ring; a new node takes small arcs from many nodes", "Cassandra, DynamoDB's ancestor Dynamo"],
          ["hash mod N", "re-hash everything when N changes", "nobody, on purpose"],
        ]}
      />
      <Callout kind="warn" title="Automatic rebalancing can make an outage worse">
        <p>
          Moving partitions copies gigabytes over the network. If a slow node is mistaken for a dead one, automatic rebalancing
          adds load to an already struggling cluster and can cascade. Many teams let the system <em>propose</em> a rebalance and
          have a human approve it.
        </p>
      </Callout>

      <h2>Secondary indexes across shards</h2>
      <p>
        Posts are sharded by <code>user_id</code>, but the search page asks "all posts with #chai". Two designs:
      </p>
      <Compare>
        <Side title="Local index (per shard)">
          <Flow chart={`flowchart TD
  Q["posts with #chai"] --> S0["shard 0<br/>local index"]
  Q --> S1["shard 1<br/>local index"]
  Q --> S2["shard 2<br/>local index"]
  S0 --> M["merge results"]
  S1 --> M
  S2 --> M`} />
          <p>Writes are local and simple. Every hashtag query is <strong>scatter/gather</strong> to all shards, and the slowest shard sets the latency.</p>
        </Side>
        <Side title="Global index (partitioned by term)">
          <Flow chart={`flowchart TD
  W["Kabir posts #chai"] --> D["data shard 1<br/>(by user_id)"]
  W -. "async update" .-> I["index shard for<br/>terms c–f"]
  Q["posts with #chai"] --> I
  I --> R["list of post ids"]`} />
          <p>A query reads one index shard. Every write may update index shards on other machines, so the index is usually updated asynchronously and can be briefly stale.</p>
        </Side>
      </Compare>

      <h2>Predict the output</h2>
      <Trap n={1} title="Pruning on a function" tag="partition pruning" q={<>On the hash-partitioned <code>posts</code>, does <code>WHERE user_id + 0 = 42</code> prune to one partition?</>}>
        <p>
          <strong>No.</strong> Pruning needs a condition directly on the partition key (or something the planner can fold to a
          constant). <code>user_id + 0</code> is an expression, so the plan scans all four partitions, just like indexes ignore
          functions wrapped around a column (<a href="#/dbms/index-design">Designing indexes</a>).
        </p>
      </Trap>
      <Trap n={2} title="Adding a 5th vnode server" tag="consistent hashing" q="Server E joins with a single vnode at position 70. Which of u1–u9 move, and to whom?">
        <p>
          E at 70 takes the arc 61–70 from C2 (72). Only <strong>u6</strong> (66) is in it, so u6 moves from C to E. Everything else
          stays.
        </p>
      </Trap>
      <Trap n={3} title="Shard by country?" tag="shard key" q="A teammate proposes sharding Chirp's posts by country across 20 servers. What goes wrong?">
        <p>
          Low cardinality and terrible skew: India and the US would be most of the data, leaving most servers idle while two
          melt. It also can't grow past ~200 shards. Use a high-cardinality key like user_id.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="Partitioning vs sharding?">
        <p>
          <b>What:</b> partitioning splits a table into pieces by a key; sharding puts those pieces on different machines.{" "}
          <b>How:</b> a router maps the key to a partition (range or hash) and the partition to a node. <b>Trade-off:</b>
          partitioning on one server gives pruning and cheap drops of old data; sharding scales storage and writes but makes
          cross-shard queries, joins and transactions hard. <b>Real system:</b> Postgres declarative partitioning on one node;
          Citus or Vitess shard Postgres/MySQL across nodes.
        </p>
      </QA>
      <QA level="mid" q="Range vs hash partitioning: when would you use each?">
        <p>
          <b>What:</b> range assigns key intervals; hash assigns hash(key). <b>How:</b> range keeps neighbours together, hash
          scatters them. <b>Trade-off:</b> range supports range scans and time-based retention but creates hotspots on sequential
          keys; hash spreads load but range queries hit every partition (our BETWEEN query scanned all four). <b>Real system:</b>
          logs and metrics by month (range); user data by user_id (hash).
        </p>
      </QA>
      <QA level="mid" q="Explain consistent hashing and why virtual nodes help.">
        <p>
          <b>What:</b> a scheme where growing an N-node cluster to N + 1 nodes moves only about 1/(N+1) of the keys (the new node's fair share). <b>How:</b> nodes and keys hash
          onto a ring; a key belongs to the next node clockwise; each node gets many virtual points. <b>Trade-off:</b> minimal
          movement, but you need many vnodes for even load and a lookup structure (sorted ring) on every router. <b>Real
          system:</b> in our ring, adding D moved 2 of 9 users (vs 8 of 9 with mod N); Cassandra and Dynamo use vnodes.
        </p>
      </QA>
      <QA level="adv" q="How do you handle a celebrity hotspot in a sharded system?">
        <p>
          <b>What:</b> one key receiving a big share of traffic, overloading its shard. <b>How:</b> detect hot keys, split them
          (key + random suffix, read all suffixes), cache their reads aggressively, or treat them separately (fan-out on read for
          celebrities). <b>Trade-off:</b> split keys make reads of that key more expensive and need bookkeeping of which keys are
          split. <b>Real system:</b> user 42's 50,000 posts tripled one partition in our lab; Twitter merges celebrity tweets at read
          time.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 6 hours)">
        <p>
          <strong>Read:</strong> DDIA 2nd edition, chapter "Sharding" (key-range vs hash, skew and hot spots, rebalancing, request
          routing, secondary indexes).
        </p>
        <p>
          <strong>Lab (roadmap T-1):</strong> build the hash-partitioned <code>posts</code> table above, check which partition
          users land in with <code>tableoid::regclass</code>, confirm pruning with EXPLAIN for 5 WHERE clauses (predict first), and
          add a RANGE-partitioned table by month. Then redo the ring stepper by hand with a 5th server.
        </p>
      </Callout>

      <Recap
        items={[
          <>Partitioning splits a table by key; sharding puts partitions on different servers. Each shard is usually replicated too.</>,
          <>Range: good for range scans and retention, prone to hotspots. Hash: even spread, range queries go everywhere.</>,
          <>Partition pruning needs the key in the WHERE clause, unwrapped.</>,
          <>Shard key: in every query, high-cardinality, evenly loaded. Celebrities break hashing; split hot keys.</>,
          <>Consistent hashing with vnodes moves ~1/(N+1) of keys when a node joins; mod N moves almost all.</>,
          <>Secondary indexes: local = scatter/gather reads; global = one-shard reads, async cross-shard writes.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You built a hash-partitioned table on Postgres and showed partition pruning (and its absence) in EXPLAIN.</>,
          <>You can trace which keys move when a node joins a consistent-hashing ring, and compare with hash mod N.</>,
          <>You can choose a shard key for a given app (feed, orders, chat) and name its hotspot risk and fix.</>,
          <>You can explain local vs global secondary indexes with a scatter/gather example.</>,
        ]}
      />
    </>
  );
}

/* ======================================================================
   Lesson 3: consistency, CAP and consensus
   ====================================================================== */

const TPC_SQL = `-- Postgres can be a 2PC participant (needs max_prepared_transactions > 0).
-- Phase 1 for order 9001: lock seat A7 and vote "yes".
BEGIN;
UPDATE seats SET sold_to = 'Asha' WHERE seat = 'A7';
PREPARE TRANSACTION 'order-9001';
-- ...the session disconnects; the coordinator has crashed and never says commit or abort.
SELECT gid, prepared, owner, database FROM pg_prepared_xacts;
-- Ravi tries to buy A7:
SET lock_timeout = '3s';
UPDATE seats SET sold_to = 'Ravi' WHERE seat = 'A7';
-- the coordinator finally recovers and sends phase 2:
COMMIT PREPARED 'order-9001';
SELECT * FROM seats ORDER BY seat;`;

const RAFT_HEAD = ["node", "log (index:term entry)", "commitIndex", "role"];

function ConsistencyBody() {
  return (
    <>
      <Scenario
        title="SeatNow sells concert tickets from two data centers"
        cast={[
          ["seat A7", "one seat, must be sold exactly once"],
          ["Mumbai and Chennai", "two data centers, each with a copy of the seat inventory"],
          ["Asha (Mumbai) and Ravi (Chennai)", "both try to buy A7 at the same moment"],
          ["coordinator", "the service that runs two-phase commit across the seats DB and the payments DB"],
          ["N1, N2, N3", "three Raft nodes that agree on who bought what"],
        ]}
      >
        <p>
          The <a href="#/dbms/seat-booking">seat-booking project</a> kept A7 from being sold twice on one Postgres server.
          Now there are two copies, far apart. The fibre between Mumbai and Chennai gets cut during a big on-sale. Should Chennai
          keep selling (and risk selling A7 twice) or refuse (and lose sales)? That is CAP, which{" "}
          <a href="#/dbms/scale-primer">Data at scale: a primer</a> gave you in one line; here it is stated precisely. Then we look at what "consistent" really means
          (linearizability), why two-phase commit can freeze a seat forever (we make Postgres do it), how Raft lets three nodes
          agree on one log, and why you can't order events by wall-clock time.
        </p>
      </Scenario>

      <h2>What goes wrong in a distributed system</h2>
      <Points>
        <li>
          <strong>The network is unreliable.</strong> A request can be lost, delayed, or its reply lost. When Chennai gets no answer
          from Mumbai, it cannot tell "Mumbai is dead" from "Mumbai is slow" from "the link is cut". All it has is a timeout.
        </li>
        <li>
          <strong>Clocks disagree.</strong> Each machine's quartz clock drifts; NTP corrects it in jumps, sometimes backwards.
        </li>
        <li>
          <strong>Processes pause.</strong> A 2-second garbage-collection pause makes a healthy leader look dead, and it wakes up
          still believing it's the leader.
        </li>
      </Points>
      <p>Every design in this lesson is a way to stay correct despite these three facts.</p>

      <h2>Linearizability vs eventual consistency</h2>
      <p>
        <strong>Linearizability</strong> (also "strong consistency") means the system behaves as if there were a single copy of the
        data and every operation happened at one instant between its start and end. Concretely: once Asha's purchase of A7 has
        completed, every later read, from any client, anywhere, must see A7 sold. <strong>Eventual consistency</strong> only
        promises that if writes stop, all copies <em>eventually</em> agree; meanwhile reads may be stale.
      </p>
      <Flow
        caption={<>A non-linearizable read. Asha's write finished before Ravi's read started, yet Ravi read the old value from a lagging copy.</>}
        chart={`sequenceDiagram
  participant Asha
  participant M as Mumbai copy
  participant C as Chennai copy
  participant Ravi
  Asha->>M: buy A7
  M-->>Asha: done, A7 sold to Asha
  Ravi->>C: is A7 free?
  C-->>Ravi: yes (replication not there yet)
  M->>C: A7 sold to Asha (arrives late)`}
      />
      <p>
        Linearizability is what you need for a seat, a username, a lock or a leader lease ("exactly one winner"). It costs
        coordination: every write (and often every read) must reach a majority or a single leader. Many features (likes, view
        counts, feeds) are fine with eventual consistency, often plus read-your-writes.
      </p>

      <h2>CAP, stated precisely</h2>
      <Callout kind="rule" title="CAP">
        <p>
          When a <strong>network partition</strong> happens (some nodes can't talk to others), a system must choose between{" "}
          <strong>Consistency</strong> (meaning linearizability) and <strong>Availability</strong> (every request to a non-failed
          node gets a non-error answer). When there is no partition, you can have both.
        </p>
      </Callout>
      <p>
        "Pick any two of C, A, P" is the misleading version: partitions are not optional, they happen to you. The real choice is
        what each node does <em>while</em> cut off:
      </p>
      <Flow
        caption={<>The fibre is cut. Ravi asks Chennai for A7.</>}
        chart={`flowchart TD
  P["partition: Chennai can't reach Mumbai"] --> Q["Ravi asks Chennai to buy A7"]
  Q --> CP{"CP or AP?"}
  CP -- "CP: stay consistent" --> E["Chennai answers: error, try later<br/>no double sale, lost sale"]
  CP -- "AP: stay available" --> S["Chennai sells A7 to Ravi<br/>Mumbai sold it to Asha too"]
  S --> FIX["after the partition heals:<br/>detect conflict, refund one, apologise"]`}
      />
      <p>
        <strong>PACELC</strong> completes the picture: if there is a <strong>P</strong>artition, choose <strong>A</strong> or{" "}
        <strong>C</strong>; <strong>E</strong>lse (normal operation), choose <strong>L</strong>atency or <strong>C</strong>
        onsistency. Even with a perfect network, waiting for a majority or a remote leader costs latency.
      </p>
      <Table
        head={["system", "during a partition", "else (normal)", "PACELC"]}
        rows={[
          ["etcd, ZooKeeper, Spanner", "minority side refuses writes", "every write waits for a majority", "PC / EC"],
          ["Cassandra, Riak (with ONE)", "every node keeps answering", "answers from the nearest replica", "PA / EL"],
          ["DynamoDB (default reads)", "keeps serving", "eventually consistent reads are cheapest; strongly consistent reads are optional", "PA / EL, tunable"],
          ["Postgres primary + async replicas", "replica reads stay up (stale); writes need the primary", "replica reads are fast but may lag", "depends on where you read"],
        ]}
      />

      <h2>Two-phase commit, and why it blocks</h2>
      <p>
        Buying a ticket must update two databases atomically: <strong>seats</strong> (A7 → Asha) and <strong>payments</strong>{" "}
        (charge Asha ₹2,500). <strong>Two-phase commit (2PC)</strong> makes them commit or abort together. A coordinator runs it:
      </p>
      <Points>
        <li>
          <strong>Phase 1, prepare</strong>: the coordinator asks each participant "can you commit?". A participant that votes{" "}
          <em>yes</em> writes everything durably and keeps its locks; from now on it has promised to commit if told to, even after
          a crash.
        </li>
        <li>
          <strong>Phase 2, commit</strong>: if all voted yes, the coordinator writes "commit" to its own log (the point of no
          return) and tells everyone; if any voted no, it tells everyone to abort.
        </li>
      </Points>
      <Flow
        caption={<>The blocking case: both participants voted yes, then the coordinator crashed before sending the decision.</>}
        chart={`sequenceDiagram
  participant C as Coordinator
  participant S as Seats DB
  participant P as Payments DB
  C->>S: prepare order-9001
  C->>P: prepare order-9001
  S-->>C: yes (A7 locked)
  P-->>C: yes (Rs 2500 held)
  Note over C: crashes before deciding
  Note over S,P: in doubt: cannot commit (did P say no?)<br/>cannot abort (did C decide commit?)
  S->>S: keeps A7 locked, waits
  Note over C: recovers, reads its log
  C->>S: commit (or abort)
  C->>P: commit (or abort)`}
      />
      <p>
        An "in doubt" participant can't decide alone: aborting could break atomicity if the coordinator had decided commit and
        another participant already committed. So it waits, holding its locks, for as long as the coordinator is down. That's
        what "2PC blocks" means. Postgres implements the participant side, so we can watch a seat freeze for real:
      </p>
      <Code
        id="cc-2pc"
        file="two_phase.sql"
        code={TPC_SQL}
        output={`BEGIN
UPDATE 1
PREPARE TRANSACTION

    gid     |             prepared             |  owner   | database
------------+----------------------------------+----------+----------
 order-9001 | 2026-11-28 14:04:28.980871+05:30 | postgres | tickets

ERROR:  canceling statement due to lock timeout
CONTEXT:  while updating tuple (0,1) in relation "seats"
Time: 3001.635 ms (00:03.002)

COMMIT PREPARED
 seat | sold_to
------+---------
 A7   | Asha
 A8   |`}
        note="The session that prepared the transaction had already disconnected, yet its lock on A7 stayed. A second prepared transaction we created even survived a server restart (pg_prepared_xacts still listed it) until ROLLBACK PREPARED. Forgotten prepared transactions also block VACUUM, exactly like the idle session in the cc-recovery lesson: they hold the cleanup horizon back."
      />
      <Callout kind="modern" title="How real systems avoid the blocking">
        <p>
          Make the coordinator itself fault-tolerant: Google Spanner and CockroachDB run each participant and the coordinator's
          decision as a Raft/Paxos-replicated group, so a new leader can finish the protocol. Microservices usually avoid 2PC
          entirely and use <strong>sagas</strong>: a sequence of local transactions with compensating actions (refund if the seat
          fails), plus an outbox table so events aren't lost.
        </p>
      </Callout>

      <h2>Consensus and Raft</h2>
      <p>
        <strong>Consensus</strong> means getting several nodes to agree on a value, and never change their minds, even if some
        crash. With it you can build a linearizable log of operations, elect exactly one leader, or hold a lock. Raft is the
        consensus algorithm designed to be understandable (etcd, Consul, CockroachDB, TiKV, Kafka's KRaft use it). Every node is a
        follower, a candidate or a leader; time is divided into numbered <strong>terms</strong>, each with at most one leader.
      </p>
      <Flow
        caption={<>Raft roles. Election timeouts are randomized (e.g. 150–300 ms) so two nodes rarely start an election at once.</>}
        chart={`stateDiagram-v2
  [*] --> Follower
  Follower --> Candidate: no heartbeat before election timeout
  Candidate --> Candidate: split vote, start a new term
  Candidate --> Leader: votes from a majority
  Candidate --> Follower: hears from a leader with term >= its own
  Leader --> Follower: sees a higher term`}
      />
      <Points>
        <li>
          <strong>Leader election.</strong> A follower that hears no heartbeat becomes a candidate, increments the term, votes for
          itself and asks others for votes. Each node votes once per term, and only for a candidate whose log is at least as
          up-to-date as its own. A majority of votes makes it leader.
        </li>
        <li>
          <strong>Log replication.</strong> Clients send commands to the leader, which appends them to its log and sends{" "}
          <code>AppendEntries</code> to followers. An entry is <strong>committed</strong> once it is stored on a majority (each node
          tracks a <strong>commitIndex</strong>: the highest log index it knows is committed, which the leader announces in every
          heartbeat); only then
          is it applied and the client answered.
        </li>
      </Points>
      <Stepper code="cs-raft" after={<Code id="cs-raft" file="raft.txt" code={`term 2, leader N1. Client: "A7 -> Asha"
1. N1 appends entry 5 to its own log
2. N1 sends AppendEntries(entry 5) to N2 and N3; N3 is cut off
3. N2 stores it and acks: 2 of 3 = majority -> committed, applied, client told OK
4. N3 reconnects and catches up
5. N1 crashes; N2 times out, becomes candidate in term 3, wins with N3's vote`} />}>
        <Step line={2} caption={<>The leader N1 (term 2) receives "sell A7 to Asha" and appends it as entry <b>5</b> in its own log. Not committed yet: one copy isn't enough.</>}>
          <Rows head={RAFT_HEAD} rows={[["N1", "… 4:2  5:2 A7→Asha", 4, "leader"], ["N2", "… 4:2", 4, "follower"], ["N3", "… 4:2", 4, "follower"]]} hl={[1]} />
        </Step>
        <Step line={3} caption={<>N1 sends AppendEntries to both followers. N3 is on the wrong side of a network cut and doesn't receive it. N2 checks that its entry 4 matches (same index and term) and appends entry 5.</>}>
          <Rows head={RAFT_HEAD} rows={[["N1", "… 4:2  5:2 A7→Asha", 4, "leader"], ["N2", "… 4:2  5:2 A7→Asha", 4, "follower"], ["N3", "… 4:2", 4, "follower (cut off)"]]} hl={[2]} dim={[3]} />
        </Step>
        <Step line={4} caption={<>N2 acks. Entry 5 is now on <b>2 of 3</b> nodes, a majority: it is <b>committed</b>. N1 applies it (A7 is Asha's) and tells the client OK. The next heartbeat tells N2 that commitIndex = 5, so N2 applies it too.</>}>
          <Rows head={RAFT_HEAD} rows={[["N1", "… 4:2  5:2 A7→Asha", 5, "leader"], ["N2", "… 4:2  5:2 A7→Asha", 5, "follower"], ["N3", "… 4:2", 4, "follower (cut off)"]]} hl={[1, 2]} />
        </Step>
        <Step line={5} caption={<>N3 reconnects. The leader's next AppendEntries carries entry 5 (and the consistency check on entry 4 passes), so N3 catches up. A follower that had extra, uncommitted entries from an old term would have them overwritten here.</>}>
          <Rows head={RAFT_HEAD} rows={[["N1", "… 4:2  5:2 A7→Asha", 5, "leader"], ["N2", "… 4:2  5:2 A7→Asha", 5, "follower"], ["N3", "… 4:2  5:2 A7→Asha", 5, "follower"]]} hl={[3]} />
        </Step>
        <Step line={6} caption={<>N1 crashes. N2's election timeout fires first: it becomes a candidate in <b>term 3</b>. N3 votes for it because N2's log is as up-to-date as its own. 2 of 3 votes → N2 is leader. Entry 5 survives: any majority that elects a leader overlaps the majority that stored the entry.</>}>
          <Rows head={RAFT_HEAD} rows={[["N1", "(crashed)", "—", "—"], ["N2", "… 4:2  5:2 A7→Asha", 5, "leader, term 3"], ["N3", "… 4:2  5:2 A7→Asha", 5, "follower, voted N2"]]} hl={[2]} dim={[1]} />
        </Step>
      </Stepper>
      <Callout kind="tip" title="Why majorities prevent split brain">
        <p>
          With 3 nodes, a leader needs 2 votes and a commit needs 2 copies. Two disjoint groups can't both have 2 of 3, so two
          leaders can't both commit in the same term; an old leader cut off with only itself can't commit anything and steps down
          when it sees a higher term. That's also why clusters have odd sizes: 3 nodes tolerate 1 failure, 5 tolerate 2; 4 nodes
          still tolerate only 1. This is the "referee" that the split-brain lab in{" "}
          <a href="#/dbms/replication">Replication</a> was missing: Patroni keeps its leader lease in etcd, which runs Raft.
        </p>
      </Callout>

      <h2>Clocks and ordering</h2>
      <p>
        Computers have two clocks. The <strong>time-of-day clock</strong> (<code>System.currentTimeMillis()</code>) is synced by
        NTP and can jump forwards or backwards. The <strong>monotonic clock</strong> (<code>System.nanoTime()</code>) only moves
        forward but means nothing across machines: use it only for measuring durations on one machine.
      </p>
      <p>
        Why wall clocks lie: suppose Mumbai's clock runs 80 ms fast. Asha updates A7's price at real time 12:00:00.100, stamped{" "}
        <strong>.180</strong> by Mumbai. Ravi updates it at real time .150 in Chennai, whose clock is right, stamped{" "}
        <strong>.150</strong>. Last-write-wins by timestamp (the multi-leader conflict rule from{" "}
        <a href="#/dbms/replication">Replication</a>) keeps Asha's value, although Ravi wrote later. NTP typically keeps
        servers within a few milliseconds, but skews of hundreds of milliseconds happen, and silently drop data under LWW.
      </p>
      <p>
        <strong>Lamport timestamps</strong> order events without physical time. Each node keeps a counter: add 1 before every event
        or send; on receiving a message with counter t, set yours to max(yours, t) + 1. Ties break by node id.
      </p>
      <Stepper code="cs-lamport" after={<Code id="cs-lamport" file="lamport.txt" code={`Mumbai (M) and Chennai (C), both counters start at 0
1. M: Asha books A7                 (local event)
2. M: send "A7 -> Asha" to C        (send event)
3. C: Ravi asks about A7            (local event, before the message arrives)
4. C: receive "A7 -> Asha" with t=2 (receive: max(local, 2) + 1)`} />}>
        <Step line={2} caption={<>Mumbai's counter goes 0 → <b>1</b> for Asha's booking.</>}>
          <Rows head={["event", "node", "Lamport time"]} rows={[["Asha books A7", "M", 1]]} />
        </Step>
        <Step line={3} caption={<>Sending is an event too: M's counter → <b>2</b>, and the message carries t = 2.</>}>
          <Rows head={["event", "node", "Lamport time"]} rows={[["Asha books A7", "M", 1], ["send A7→Asha", "M", 2]]} />
        </Step>
        <Step line={4} caption={<>Meanwhile in Chennai, Ravi's request is C's first event: counter → <b>1</b>. It has the same number as Asha's booking: these two events are <em>concurrent</em> (neither could have influenced the other).</>}>
          <Rows head={["event", "node", "Lamport time"]} rows={[["Asha books A7", "M", 1], ["Ravi asks", "C", 1], ["send A7→Asha", "M", 2]]} />
        </Step>
        <Step line={5} caption={<>The message arrives at C: max(1, 2) + 1 = <b>3</b>. Rule: if event a could have caused event b, then L(a) &lt; L(b). The reverse is not true: a smaller number doesn't prove causation. Sorting by (time, node id) gives one total order every node agrees on.</>}>
          <Rows head={["event", "node", "Lamport time"]} rows={[["Asha books A7", "M", 1], ["Ravi asks", "C", 1], ["send A7→Asha", "M", 2], ["receive A7→Asha", "C", 3]]} hl={[4]} />
        </Step>
      </Stepper>
      <p>
        Lamport timestamps can't tell you that two events were concurrent. <strong>Vector clocks</strong> can: each node keeps
        one counter <em>per node</em>. Asha's price write in Mumbai is stamped [M:1, C:0]; Ravi's write in Chennai, made before
        Mumbai's update reached him, is stamped [M:0, C:1]. Neither vector is ≤ the other in every position, so the writes are{" "}
        <strong>concurrent</strong>: a real conflict to resolve or show the user, instead of one silently winning as under LWW.
        A later write in Chennai after receiving Mumbai's update would be [M:1, C:2], which is ≥ [M:1, C:0] everywhere, so it
        safely replaces Asha's value.
      </p>
      <Rows
        title="Comparing vector clocks against Asha's write [M:1, C:0]"
        head={["write", "where", "vector clock", "compared with Asha's"]}
        rows={[
          ["Asha sets the price", "Mumbai", "[M:1, C:0]", "—"],
          ["Ravi sets the price (Asha's not seen yet)", "Chennai", "[M:0, C:1]", "M smaller, C bigger: concurrent → conflict"],
          ["Ravi sets it again (after receiving Asha's)", "Chennai", "[M:1, C:2]", "≥ in every position: newer, replaces it"],
        ]}
        hl={[2]}
        note="Rule: a is before b if every counter of a is ≤ b's (and they differ). If neither is before the other, the writes were concurrent."
      />
      <Callout kind="modern" title="Physical time done carefully">
        <p>
          Google Spanner's TrueTime returns an interval [earliest, latest] guaranteed to contain the real time (GPS and atomic
          clocks keep it to a few ms), and a commit waits out the uncertainty before becoming visible. CockroachDB uses hybrid
          logical clocks: a physical timestamp plus a Lamport-style counter.
        </p>
      </Callout>

      <h2>Predict the output</h2>
      <Trap n={1} title="Partitioned Raft" tag="consensus" q="A 5-node Raft cluster splits into groups of 2 (with the old leader) and 3. What happens on each side?">
        <p>
          The side of 3 elects a new leader in a higher term and keeps committing (3 of 5 is a majority). The old leader's side of 2
          can still accept client requests but can never commit them (no majority); when the partition heals it sees the higher term,
          steps down, and its uncommitted entries are overwritten. CP behaviour: the minority is unavailable for writes.
        </p>
      </Trap>
      <Trap n={2} title="Even-sized cluster" tag="quorum" q="Why don't people run 4-node etcd clusters?">
        <p>
          A majority of 4 is 3, so 4 nodes tolerate only 1 failure, the same as 3 nodes, while every write must reach one more
          node. 5 nodes tolerate 2.
        </p>
      </Trap>
      <Trap n={3} title="Is it CAP?" tag="CAP" q="A single Postgres server goes down for 10 minutes. Is that 'choosing C over A' in the CAP sense?">
        <p>
          <strong>No.</strong> CAP is about what non-failed nodes do during a network partition. A crashed single server is simply
          unavailable; there's no second node making a choice. CAP is often misapplied this way.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="State the CAP theorem precisely.">
        <p>
          <b>What:</b> during a network partition, a replicated system must choose linearizable consistency or availability (every
          request to a non-failed node gets a non-error answer). <b>How:</b> a node cut off from the others can either answer
          (possibly stale or conflicting) or refuse. <b>Trade-off:</b> without a partition you can have both; PACELC adds that in
          normal operation you trade latency against consistency. <b>Real system:</b> etcd/ZooKeeper refuse writes on the minority
          side (CP); Cassandra at consistency ONE keeps answering (AP).
        </p>
      </QA>
      <QA level="mid" q="What is linearizability, and how is it different from serializability?">
        <p>
          <b>What:</b> linearizability is a recency guarantee on single objects: once a write completes, all later reads see it, as
          if there were one copy. Serializability is about transactions: the result equals some serial order of whole transactions.{" "}
          <b>How:</b> linearizability needs a single leader or quorum coordination per operation; serializability needs concurrency
          control (2PL, SSI). <b>Trade-off:</b> both cost coordination; you can have either without the other (strict
          serializability is both). <b>Real system:</b> etcd reads are linearizable; Postgres SERIALIZABLE is serializable but a
          read on an async replica isn't linearizable.
        </p>
      </QA>
      <QA level="mid" q="How does two-phase commit work and why does it block?">
        <p>
          <b>What:</b> an atomic commit protocol across several participants. <b>How:</b> prepare (participants make the transaction
          durable, keep locks, vote), then the coordinator logs the decision and tells everyone. <b>Why it blocks:</b> a participant
          that voted yes can't decide alone; if the coordinator dies, it waits with locks held. <b>Real system:</b> in our PG18 lab,
          a prepared transaction kept seat A7 locked after its session disconnected and even across a restart; Ravi's UPDATE timed
          out after 3 s until COMMIT PREPARED. Spanner replicates the coordinator with Paxos; microservices use sagas.
        </p>
      </QA>
      <QA level="adv" q="Explain Raft leader election and log replication.">
        <p>
          <b>What:</b> a consensus algorithm that keeps a replicated log identical on a majority. <b>How:</b> followers time out and
          become candidates in a new term; nodes vote once per term and only for candidates with up-to-date logs; a majority makes a
          leader. The leader appends entries and replicates them with AppendEntries; an entry is committed once on a majority, then
          applied. <b>Trade-off:</b> tolerates f failures with 2f + 1 nodes; every write pays a majority round trip; a minority
          partition can't write. <b>Real system:</b> etcd (Kubernetes' brain) and CockroachDB ranges run Raft.
        </p>
      </QA>
      <QA level="adv" q="Why can't you order events across machines by timestamp? What do you use instead?">
        <p>
          <b>What:</b> wall clocks on different machines disagree and can jump. <b>How it fails:</b> last-write-wins with a fast
          clock keeps the earlier write and silently drops the later one. <b>Instead:</b> Lamport clocks (total order consistent
          with causality), vector clocks (detect concurrency), or a single leader / consensus log that assigns the order.{" "}
          <b>Trade-off:</b> logical clocks don't match real time; TrueTime-style bounded clocks need special hardware. <b>Real
          system:</b> Cassandra uses LWW with client timestamps (so clock skew matters); Spanner waits out TrueTime uncertainty.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 10 hours)">
        <p>
          <strong>Watch:</strong>{" "}
          <a href="https://www.youtube.com/playlist?list=PLeKd45zvjcDFUEv_ohr_HdUFe97RItdiB">Kleppmann's Cambridge distributed systems lectures</a>{" "}
          (free, 23 short videos): 3.1–3.3 (physical time, clock sync, causality), 4.1 (logical time: Lamport and vector clocks),
          5.1–5.2 (replication, quorums), 6.1–6.2 (consensus, Raft), 7.1–7.3 (two-phase commit, linearizability, eventual
          consistency) and 8.2 (Google Spanner).
        </p>
        <p>
          <strong>Read:</strong> DDIA 2nd edition, chapters "The Trouble with Distributed Systems" and "Consistency and Consensus".
          Play with the interactive Raft visualization at <a href="https://raft.github.io">raft.github.io</a>: kill the leader,
          partition the cluster, watch terms.
        </p>
        <p>
          <strong>Lab:</strong> set <code>max_prepared_transactions = 5</code> on a scratch Postgres, reproduce the in-doubt lock
          above, restart the server and confirm the prepared transaction is still there.
        </p>
      </Callout>

      <Recap
        items={[
          <>Networks lose and delay messages, clocks drift and jump, processes pause: a timeout can't tell slow from dead.</>,
          <>Linearizable = behaves like one copy with a recency guarantee; eventual = copies converge when writes stop.</>,
          <>CAP: during a partition choose C (refuse) or A (answer, maybe wrongly). PACELC: else choose latency or consistency.</>,
          <>2PC: prepare then commit; a yes-voter is stuck holding locks if the coordinator dies. Replicate the coordinator or use sagas.</>,
          <>Raft: terms, randomized election timeouts, majority votes and majority commits; 2f + 1 nodes tolerate f failures.</>,
          <>Order events with Lamport clocks or a consensus log, not wall-clock timestamps.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can state CAP precisely (C = linearizability, choice only during a partition) and add PACELC with one example system per class.</>,
          <>You can explain why 2PC blocks with a sequence diagram, and you reproduced an in-doubt prepared transaction in Postgres.</>,
          <>You can walk Raft leader election and the commit of one log entry on a 3-node cluster, including a crashed leader.</>,
          <>You can show with numbers why last-write-wins on wall clocks loses data, and compute Lamport timestamps for a message exchange.</>,
          <>You can explain quorums (w + r &gt; n) and consistent hashing (from <a href="#/dbms/replication">Replication</a> and <a href="#/dbms/sharding">Partitioning and sharding</a>) in under 2 minutes each.</>,
        ]}
      />
    </>
  );
}

/* ======================================================================
   Lesson 4: caching in front of a database
   ====================================================================== */

const STALE_JAVA = `import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicLong;

/** Cache-aside with two threads: a product page (reader) and a price update (writer). */
public class StaleSet {
    static final Map<String, Integer> db = new ConcurrentHashMap<>();
    static final Map<String, Integer> cache = new ConcurrentHashMap<>();

    // Leases: on a miss the cache hands out a token; a delete cancels it; a set with a cancelled token is ignored.
    static final Map<String, Long> leases = new ConcurrentHashMap<>();
    static final AtomicLong nextToken = new AtomicLong(1);

    static long getLease(String k) { long t = nextToken.getAndIncrement(); leases.put(k, t); return t; }
    static boolean setWithLease(String k, int v, long token) {
        boolean ok = leases.remove(k, token);          // only the current lease holder may fill the cache
        if (ok) cache.put(k, v);
        return ok;
    }
    static void invalidate(String k) { cache.remove(k); leases.remove(k); }

    public static void main(String[] args) throws Exception {
        run(false);
        run(true);
    }

    static void run(boolean useLeases) throws Exception {
        db.put("price:42", 999);
        cache.clear();
        leases.clear();
        CountDownLatch readerReadDb = new CountDownLatch(1), writerDone = new CountDownLatch(1);

        Thread reader = new Thread(() -> {
            try {
                Integer hit = cache.get("price:42");                      // 1. miss
                long token = useLeases ? getLease("price:42") : 0;
                int fromDb = db.get("price:42");                          // 2. reads 999
                readerReadDb.countDown();
                writerDone.await();                                       //    ...GC pause / slow network...
                if (hit == null) {
                    if (useLeases) {
                        boolean ok = setWithLease("price:42", fromDb, token);
                        System.out.println("  reader: set cache = " + fromDb + (ok ? " (accepted)" : " (rejected: lease was cancelled)"));
                    } else {
                        cache.put("price:42", fromDb);                    // 5. writes the OLD price
                        System.out.println("  reader: set cache = " + fromDb);
                    }
                }
            } catch (InterruptedException e) { throw new RuntimeException(e); }
        });
        Thread writer = new Thread(() -> {
            try {
                readerReadDb.await();
                db.put("price:42", 799);                                  // 3. sale starts
                invalidate("price:42");                                   // 4. delete the cache entry
                System.out.println("  writer: db = 799, cache entry deleted");
                writerDone.countDown();
            } catch (InterruptedException e) { throw new RuntimeException(e); }
        });
        System.out.println(useLeases ? "with leases:" : "plain cache-aside:");
        reader.start(); writer.start(); reader.join(); writer.join();
        System.out.println("  db = " + db.get("price:42") + ", cache = " + cache.get("price:42")
                + (db.get("price:42").equals(cache.get("price:42")) || cache.get("price:42") == null ? "  -> OK" : "  -> STALE until TTL expires"));
    }
}`;

const CACHE_ASIDE = `Product getProduct(int id) {
    String key = "product:" + id;
    Product p = redis.get(key);                    // 1. try the cache
    if (p != null) return p;                       //    hit: ~0.2 ms
    p = db.query("SELECT * FROM products WHERE id = ?", id);   // 2. miss: ask Postgres
    redis.set(key, p, Duration.ofMinutes(5));      // 3. fill the cache, with a TTL
    return p;
}

void updatePrice(int id, int price) {
    db.update("UPDATE products SET price = ? WHERE id = ?", price, id);   // 1. source of truth first
    redis.delete("product:" + id);                 // 2. then DELETE the cached copy (don't SET it)
}`;

function CachingBody() {
  return (
    <>
      <Scenario
        title="A flash sale on kurta #42"
        cast={[
          ["products (Postgres)", "the source of truth: kurta #42 costs ₹999 until the sale starts at 12:00, then ₹799"],
          ["Redis", "the cache in front of it: key product:42 (or price:42) holds a copy"],
          ["product-page threads", "readers: on a cache miss they load from Postgres and fill Redis"],
          ["admin price update", "the writer: changes the price in Postgres and deletes the cached copy"],
          ["10,000 shoppers", "all open the kurta page in the first second of the sale"],
        ]}
      >
        <p>
          The product page is read a million times a day and the price changes twice. A cache makes those reads cost a fraction of
          a millisecond and keeps Postgres calm. But at 12:00 two things go wrong: some pages keep showing ₹999 for five minutes
          after the price changed (a <em>stale set</em>), and the moment the cached entry expires, 10,000 requests hit Postgres at
          once (a <em>thundering herd</em>). We reproduce the first with two Java threads, fix it with leases, and use the same
          idea for the second.
        </p>
      </Scenario>

      <h2>Why cache, and what it costs</h2>
      <p>
        A Redis <code>GET</code> inside the same data center takes roughly 0.1–0.5 ms; even a fast Postgres query is a few
        milliseconds plus a connection from a limited pool. A cache with a 95% <strong>hit ratio</strong> sends only 1 in 20 reads
        to the database. The price is that there are now <strong>two copies</strong> of the data, and every pattern below is a
        different answer to "how do they stay in step?".
      </p>

      <h2>Caching patterns</h2>
      <Code id="ca-aside" file="ProductService.java (sketch)" code={CACHE_ASIDE} note="Pseudocode with made-up redis/db helpers, to show the shape; the runnable version of the race is further down." />
      <Compare>
        <Side title="Cache-aside read">
          <Flow chart={`flowchart TD
  R["GET product:42"] --> H{"in Redis?"}
  H -- "hit" --> OK["return it"]
  H -- "miss" --> DB["SELECT from Postgres"]
  DB --> SET["SET product:42 EX 300"]
  SET --> OK`} />
        </Side>
        <Side title="Cache-aside write">
          <Flow chart={`flowchart TD
  W["admin: price 799"] --> U["UPDATE products<br/>in Postgres"]
  U --> D["DEL product:42"]
  D --> N["next read misses<br/>and loads 799"]`} />
        </Side>
      </Compare>
      <Table
        head={["pattern", "who loads / writes the DB", "freshness", "risk", "typical use"]}
        rows={[
          ["cache-aside (lazy loading)", "the app: read cache, on miss read DB and fill; on write update DB and delete the key", "stale until delete or TTL", "races (below), cold-start stampedes", "the default for web apps with Redis/Memcached"],
          ["read-through", "the cache library loads from the DB on a miss", "same as cache-aside", "same, but the logic is in one place", "Caffeine/Guava LoadingCache, CDN origin pulls"],
          ["write-through", "every write goes to the cache and the DB synchronously", "fresh", "slower writes; cache fills with data nobody reads", "small, read-heavy data that must be fresh"],
          ["write-behind (write-back)", "writes go to the cache; it flushes to the DB later in batches", "cache is newest", "cache crash loses writes", "counters, view counts, high-volume metrics"],
        ]}
      />

      <h2>TTLs</h2>
      <p>
        A <strong>TTL</strong> (time to live) makes every entry expire after a while, so even if an invalidation is missed, the
        staleness is bounded (5 minutes for <code>EX 300</code>). Two practical rules: always set one, and add{" "}
        <strong>jitter</strong> (300 s ± random 30 s) so entries written together don't all expire together.
      </p>

      <h2>Redis basics</h2>
      <p>
        Redis is an in-memory key-value server. It runs commands one at a time on a single thread, so every command is atomic.
        Values can be strings, hashes, lists, sets and sorted sets. It can persist to disk (RDB snapshots, AOF log), but treat it
        as a cache that may lose data, not as your source of truth. Real output from a local <code>redis-server</code>:
      </p>
      <Code
        id="ca-redis"
        file="Terminal"
        code={`redis-cli SET product:42 '{"name":"kurta","price":999}' EX 300   # value with a 300 s TTL
redis-cli GET product:42
redis-cli TTL product:42
redis-cli DEL product:42                                          # invalidate
redis-cli GET product:42
redis-cli SET lock:product:42 worker-7 NX PX 5000                 # NX: only if absent; PX: expires in 5 s
redis-cli SET lock:product:42 worker-9 NX PX 5000                 # second worker loses
redis-cli INCR views:product:42                                   # atomic counter
redis-cli INCR views:product:42`}
        output={`OK
"{\\"name\\":\\"kurta\\",\\"price\\":999}"
(integer) 300
(integer) 1
(nil)
OK
(nil)
(integer) 1
(integer) 2`}
        note="(nil) after DEL: the key is gone. SET … NX is how you build a simple lock or 'only one refresher' flag; the expiry makes sure a crashed holder can't keep it forever."
      />

      <h2>The stale-set race</h2>
      <p>
        Cache-aside has a classic race between a reader filling the cache and a writer invalidating it. If the reader reads the
        database <em>before</em> the update but writes the cache <em>after</em> the delete, the old value goes into the cache and
        stays there until the TTL expires.
      </p>
      <Flow
        caption={<>The race, in the order the steps really happen. Each step on its own is correct; the interleaving is the bug.</>}
        chart={`sequenceDiagram
  participant R as Reader (product page)
  participant C as Redis
  participant DB as Postgres
  participant W as Writer (admin)
  R->>C: GET price:42
  C-->>R: miss
  R->>DB: SELECT price
  DB-->>R: 999
  Note over R: pauses (GC, slow network)
  W->>DB: UPDATE price = 799
  W->>C: DEL price:42
  R->>C: SET price:42 = 999
  Note over C: stale 999 until the TTL expires`}
      />
      <p>
        We forced exactly this interleaving with two Java threads and latches, then fixed it with <strong>leases</strong>: on a
        miss, the cache hands the reader a token; a delete cancels any outstanding token; a set is accepted only with a still-valid
        token. The reader's late set is rejected. (The <a href="#/dbms/capstone-queue">job queue</a>'s lease was a claim
        that expires with time; this one is a token that a delete cancels. Same idea: you may act only while your permission is
        still valid.)
      </p>
      <Code
        id="ca-java"
        file="StaleSet.java"
        code={STALE_JAVA}
        output={`plain cache-aside:
  writer: db = 799, cache entry deleted
  reader: set cache = 999
  db = 799, cache = 999  -> STALE until TTL expires
with leases:
  writer: db = 799, cache entry deleted
  reader: set cache = 999 (rejected: lease was cancelled)
  db = 799, cache = null  -> OK`}
        note="Compiled and run on JDK 26. Two ConcurrentHashMaps stand in for Postgres and Redis so the race is deterministic. Leases come from Facebook's modified memcached; Redis has no leases, but a version key does the same job (next section)."
      />
      <h3>The same fix in Redis: a version key and WATCH</h3>
      <p>
        Keep a counter <code>ver:price:42</code> next to the cached value. The <strong>writer</strong> updates Postgres, then{" "}
        <code>INCR ver:price:42</code>, then <code>DEL price:42</code>. The <strong>reader</strong> runs <code>WATCH
        ver:price:42</code> <em>before</em> it reads the database, and fills the cache inside <code>MULTI … EXEC</code>. If the
        version changed in between, Redis refuses the whole transaction: <code>EXEC</code> returns nil. Real run on a local Redis,
        reader and writer on two connections:
      </p>
      <Compare>
        <Side title="Reader (product page)">
          <Code id="ca-watch" file="redis-cli (reader)" lang="text" code={`WATCH ver:price:42
GET ver:price:42
# ...reads 999 from Postgres, then pauses...
MULTI
SET price:42 999 EX 300
EXEC`} output={`OK
"7"
OK
QUEUED
(nil)`} />
        </Side>
        <Side title="Writer (during the pause)">
          <Code id="ca-ver" file="redis-cli (writer)" lang="text" code={`# after UPDATE products SET price = 799 in Postgres:
INCR ver:price:42
DEL price:42
# later, anyone:
GET price:42`} output={`(integer) 8
(integer) 0

(nil)`} />
        </Side>
      </Compare>
      <p>
        EXEC returned nil, so the stale 999 never reached the cache; the next reader loads 799. (Without a writer in between, the
        same reader sequence ended with <code>1) OK</code> and <code>GET price:42</code> returned <code>"799"</code>.) Note what
        doesn't work: <code>WATCH price:42</code> itself. The key is absent during a miss, and <code>DEL</code> of an absent key
        (see the writer's <code>(integer) 0</code>) changes nothing, so the watch would never fire. A Lua script that compares the
        version and sets the value in one step is the other common way to do this compare-and-set.
      </p>

      <Callout kind="trap" title="Why delete, not update, on write?">
        <p>
          If writers <em>set</em> the new value instead of deleting, two concurrent writers can apply their DB updates in one order
          and their cache sets in the other: DB ends at ₹799, cache at ₹899, with no TTL-free way to notice. Deleting is
          idempotent and order-independent; the next reader loads whatever the DB says.
        </p>
      </Callout>

      <h2>The thundering herd</h2>
      <p>
        At 12:00:00 the entry for kurta #42 expires (or gets deleted by the price change). In the next 50 ms, 10,000 page views
        all miss and all run the same Postgres query. The database, sized for a 95% hit ratio, gets 10,000 identical queries at
        once and slows down for everyone. This is a <strong>thundering herd</strong> (or cache stampede).
      </p>
      <p>
        Facebook's memcache paper (section 3) solved both problems with the same lease mechanism: the cache hands out at most one
        lease token per key every few seconds. Only the token holder goes to the database; everyone else is told to wait a few
        milliseconds and retry (or, where the page can tolerate it, gets the slightly stale value).
      </p>
      <Stepper code="ca-herd" after={<Code id="ca-herd" file="herd.txt" code={`12:00:00.000  product:42 expires
12:00:00.001  request #1 misses -> gets lease token 1
12:00:00.002  requests #2 .. #10000 miss -> no token: "retry in 5 ms"
12:00:00.009  #1 loads ₹799 from Postgres, SET with token 1 -> accepted
12:00:00.012  #2 .. #10000 retry -> HIT`} />}>
        <Step line={1} caption={<>The entry expires. Without protection, every request from now on goes to Postgres until someone refills the cache.</>}>
          <Rows head={["who", "Redis says", "goes to Postgres?"]} rows={[["all 10,000", "miss", "yes: 10,000 identical queries"]]} note="The unprotected case, for comparison." />
        </Step>
        <Step line={2} caption={<>With leases, the first miss gets token 1 and is the only request allowed to load the value.</>}>
          <Rows head={["who", "Redis says", "goes to Postgres?"]} rows={[["#1", "miss + lease token 1", "yes"], ["#2 … #10000", "—", "—"]]} hl={[1]} />
        </Step>
        <Step line={3} caption={<>Every other miss in the same window gets no token, only "someone is already loading it, retry shortly".</>}>
          <Rows head={["who", "Redis says", "goes to Postgres?"]} rows={[["#1", "lease token 1", "yes (loading)"], ["#2 … #10000", "miss, no token: wait 5 ms", "no"]]} hl={[2]} />
        </Step>
        <Step line={4} caption={<>#1 reads ₹799 and sets it with its token: accepted, because no delete has happened since the token was issued.</>}>
          <Rows head={["who", "Redis says", "goes to Postgres?"]} rows={[["#1", "SET accepted (token 1)", "1 query in total"], ["#2 … #10000", "waiting", "no"]]} hl={[1]} />
        </Step>
        <Step line={5} caption={<>The waiting requests retry and hit. Postgres saw <b>1</b> query instead of 10,000.</>}>
          <Rows head={["who", "Redis says", "goes to Postgres?"]} rows={[["#1", "—", "done"], ["#2 … #10000", "HIT ₹799", "no"]]} hl={[2]} />
        </Step>
      </Stepper>
      <Points>
        <li><strong>Request coalescing</strong> ("single-flight") inside each app server: concurrent misses for the same key share one load.</li>
        <li><strong>A lock flag</strong>: <code>SET refresh:product:42 1 NX PX 2000</code>; whoever gets it reloads, the rest serve stale or retry.</li>
        <li><strong>Early refresh</strong>: refresh a hot key in the background shortly before it expires (probabilistically, so not everyone does).</li>
        <li><strong>Jittered TTLs</strong> so a deploy that filled 100,000 keys doesn't expire them all in the same second.</li>
      </Points>

      <h2>Invalidation strategies</h2>
      <Table
        head={["strategy", "how", "trade-off"]}
        rows={[
          ["TTL only", "never invalidate; just let entries expire", "simple; stale for up to the TTL"],
          ["delete on write", "the code that updates the DB deletes the key (cache-aside)", "fresh quickly; every write path must remember; races need leases/versions"],
          ["versioned keys", "store product:42:v7; bump the version in the DB on change; readers ask for the current version's key", "old versions just age out; one extra lookup for the version"],
          ["change data capture", "a process tails the database's log (WAL / binlog, e.g. with Debezium) and deletes keys for every changed row", "catches every write path, even manual SQL; more infrastructure; slight delay"],
        ]}
      />
      <Callout kind="modern" title="How Facebook did it">
        <p>
          In the memcache paper, the main stream of invalidations doesn't come from web servers: a daemon on each database reads
          MySQL's commit log and broadcasts deletes to every cache cluster, so every committed change invalidates its keys, even
          across regions. (The web server that made the change also deletes the key in its own cluster, so the user sees their
          edit at once.) That is change data capture before the name existed.
        </p>
      </Callout>

      <h2>Predict the output</h2>
      <Trap n={1} title="No TTL" tag="staleness" q="The team removes the TTL 'because we delete on every write'. A batch job updates 5,000 prices with plain SQL. What do shoppers see?">
        <p>
          Old prices, <strong>forever</strong>: the batch job's SQL didn't go through the code that deletes keys, and with no TTL
          nothing ever expires them. Keep a TTL as a safety net, or invalidate from the database log (CDC).
        </p>
      </Trap>
      <Trap n={2} title="Caching 'not found'" tag="penetration" q="Bots request /product/999999999 (doesn't exist) 1,000 times a second. With cache-aside as written above, what happens?">
        <p>
          Every request misses (there's nothing to cache), so all 1,000/s go to Postgres: <em>cache penetration</em>. Cache the
          negative result too (<code>SET product:999999999 "none" EX 60</code>) or put a Bloom filter of valid ids in front (the
          same "definitely not here" filter LSM trees use, from <a href="#/dbms/scale-primer">Data at scale: a primer</a>).
        </p>
      </Trap>
      <Trap n={3} title="Write-behind and a crash" tag="durability" q="View counts are written to Redis and flushed to Postgres every 10 s. Redis restarts without persistence. What's lost?">
        <p>
          Up to 10 seconds of view increments. Fine for view counts; never acceptable for orders or payments. Write-behind is a
          durability trade-off you choose per data type.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="Explain cache-aside and its alternatives.">
        <p>
          <b>What:</b> patterns for keeping a cache and a database in step. <b>How:</b> cache-aside: app reads cache, on miss reads DB
          and fills, on write updates DB and deletes the key; read-through: the cache loads itself; write-through: write both
          synchronously; write-behind: write the cache, flush later. <b>Trade-off:</b> cache-aside is simple and resilient (cache down
          = slower, not broken) but has races; write-through is fresh but slows writes; write-behind is fast but can lose data.{" "}
          <b>Real system:</b> most Redis/Memcached setups are cache-aside with TTLs.
        </p>
      </QA>
      <QA level="mid" q="What is the stale-set race and how do you prevent it?">
        <p>
          <b>What:</b> a reader loads an old value from the DB, a writer updates the DB and deletes the key, then the reader writes the
          old value into the cache. <b>How to prevent:</b> leases (a delete invalidates outstanding fill tokens), version checks on
          set, delayed double-delete, short TTLs as the backstop. <b>Trade-off:</b> leases need cache support and add a round trip on
          misses. <b>Real system:</b> our two-thread Java run left cache = 999 with DB = 799 until the lease version rejected the
          late set; Facebook's memcache added leases for exactly this, and in Redis a WATCHed version key made EXEC return nil.
        </p>
      </QA>
      <QA level="mid" q="What is a thundering herd and how do you handle it?">
        <p>
          <b>What:</b> many requests miss the same hot key at once (expiry, deploy, cache restart) and all hit the database.{" "}
          <b>How:</b> leases or a lock flag so one request refills, request coalescing per server, serving stale while refreshing,
          early refresh, jittered TTLs, and warming the cache before traffic. <b>Trade-off:</b> waiting requests see a little extra
          latency or a slightly stale value. <b>Real system:</b> memcache leases cut the herd to one DB query per key per few
          seconds.
        </p>
      </QA>
      <QA level="adv" q="How would you keep a cache consistent with Postgres across many services that write to it?">
        <p>
          <b>What:</b> invalidation must happen for every write, from any writer. <b>How:</b> don't trust each service to remember;
          tail the WAL with logical decoding (the machinery behind logical replication in{" "}
          <a href="#/dbms/replication">Replication</a>; Debezium packages it) and delete affected keys in commit order; keep TTLs as a safety net; use
          versioned keys or leases for the read/fill race. <b>Trade-off:</b> extra infrastructure and a small invalidation delay;
          true linearizability through a cache isn't practical, so decide which data may be stale (product description) and which
          must be read from the DB (stock count at checkout). <b>Real system:</b> Facebook's commit-log-driven invalidation daemon.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 5 hours)">
        <p>
          <strong>Read:</strong> <a href="https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf">Scaling
          Memcache at Facebook</a> (NSDI 2013), section 3 (in a cluster: latency, leases for stale sets and thundering herds, pools).
        </p>
        <p>
          <strong>Redis lab (roadmap T-9):</strong> install Redis locally, reproduce the stale-set race with two Java threads against
          real Redis + Postgres (use a latch to force the interleaving, as in <code>StaleSet.java</code>), then fix it with the version
          key from this lesson: the writer does <code>INCR ver:price:42</code> before <code>DEL price:42</code>; the reader WATCHes
          the version key before reading Postgres and sets the value inside MULTI/EXEC (or in a Lua compare-and-set).
        </p>
      </Callout>

      <Recap
        items={[
          <>A cache is a second copy; every pattern is a policy for keeping copies in step. Cache-aside + TTL is the default.</>,
          <>On write: update the DB, then delete the key (don't set it).</>,
          <>Stale-set race: a slow reader refills the cache with an old value after the delete. Fix: leases / version checks, TTL as backstop.</>,
          <>Thundering herd: a hot key expires and everyone hits the DB. Fix: one refiller (lease, lock flag, coalescing), stale-while-refresh, jitter.</>,
          <>Invalidation: TTL, delete-on-write, versioned keys, or change data capture from the WAL.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can draw cache-aside read and write paths and say why the write deletes instead of sets.</>,
          <>You reproduced the stale-set race with two threads (with real Redis, or the Java version above) and fixed it.</>,
          <>You can explain thundering herd and leases from the memcache paper in your own words.</>,
          <>You can pick an invalidation strategy for a given feature and name its staleness window.</>,
        ]}
      />
    </>
  );
}

/* ======================================================================
   Capstone C1: a job queue on Postgres
   ====================================================================== */

const Q_SCHEMA = `CREATE TABLE jobs (
  id              bigserial PRIMARY KEY,
  kind            text        NOT NULL,
  payload         jsonb       NOT NULL,
  idempotency_key text        UNIQUE,             -- same receipt enqueued twice -> one job
  status          text        NOT NULL DEFAULT 'ready'
                  CHECK (status IN ('ready', 'running', 'done', 'dead')),
  attempts        int         NOT NULL DEFAULT 0,
  max_attempts    int         NOT NULL DEFAULT 5,
  run_after       timestamptz NOT NULL DEFAULT now(),  -- not before this time (backoff)
  locked_by       text,                           -- which worker holds the lease
  locked_until    timestamptz,                    -- the lease: after this, anyone may reclaim
  last_error      text
);
CREATE INDEX jobs_claim_idx ON jobs (run_after, id) WHERE status IN ('ready', 'running');

INSERT INTO jobs (kind, payload, idempotency_key) VALUES
  ('send_receipt', '{"order": 501, "to": "asha@example.com"}',  'receipt:501'),
  ('send_receipt', '{"order": 502, "to": "ravi@example.com"}',  'receipt:502'),
  ('send_receipt', '{"order": 503, "to": "meera@example.com"}', 'receipt:503');
SELECT id, kind, payload ->> 'order' AS order_no, status FROM jobs ORDER BY id;`;

const Q_CLAIM = `UPDATE jobs
SET status       = 'running',
    attempts     = attempts + 1,
    locked_by    = :'worker',
    locked_until = now() + interval '30 seconds'
WHERE id = (
  SELECT id FROM jobs
  WHERE (status = 'ready'   AND run_after <= now())
     OR (status = 'running' AND locked_until < now())   -- lease expired: worker died
  ORDER BY run_after, id
  LIMIT 1
  FOR UPDATE SKIP LOCKED
)
RETURNING id, payload ->> 'order' AS order_no, attempts, locked_by;`;

const Q_LEASE = `-- worker-A was killed (kill -9) while holding job 1. Pretend 30 s have passed:
UPDATE jobs SET locked_until = now() - interval '1 second' WHERE id = 1;
\\set worker worker-C
\\i claim.sql
-- worker-A comes back from a long GC pause and tries to finish job 1:
UPDATE jobs SET status = 'done', locked_until = NULL
WHERE id = 1 AND locked_by = 'worker-A';
-- worker-B finishes job 2 normally:
UPDATE jobs SET status = 'done', locked_until = NULL
WHERE id = 2 AND locked_by = 'worker-B';
-- worker-C fails on job 1 (SMTP timeout): back off 2^attempts seconds, or give up
UPDATE jobs
SET status       = CASE WHEN attempts >= max_attempts THEN 'dead' ELSE 'ready' END,
    run_after    = now() + interval '1 second' * power(2, attempts),
    locked_by    = NULL,
    locked_until = NULL,
    last_error   = 'SMTP timeout'
WHERE id = 1 AND locked_by = 'worker-C'
RETURNING id, status, attempts, run_after - now() AS retry_in;
-- the same receipt enqueued twice (user double-clicked "Pay"):
INSERT INTO jobs (kind, payload, idempotency_key)
VALUES ('send_receipt', '{"order": 503, "to": "meera@example.com"}', 'receipt:503')
ON CONFLICT (idempotency_key) DO NOTHING;
SELECT id, status, attempts, locked_by, last_error FROM jobs ORDER BY id;`;

const Q_JAVA = `import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

/** One worker: claim a job (short transaction), run it outside any transaction, then ack or retry. */
public class JobWorker implements Runnable {
    static final String CLAIM = """
        UPDATE jobs
        SET status = 'running', attempts = attempts + 1,
            locked_by = ?, locked_until = now() + interval '30 seconds'
        WHERE id = (
          SELECT id FROM jobs
          WHERE (status = 'ready'   AND run_after <= now())
             OR (status = 'running' AND locked_until < now())
          ORDER BY run_after, id
          LIMIT 1
          FOR UPDATE SKIP LOCKED)
        RETURNING id, payload::text, attempts, max_attempts""";
    static final String RESULT = """
        INSERT INTO results (job_id, done_by) VALUES (?, ?)
        ON CONFLICT (job_id) DO NOTHING""";
    static final String DONE = """
        UPDATE jobs SET status = 'done', locked_until = NULL
        WHERE id = ? AND locked_by = ? AND status = 'running'""";
    static final String FAIL = """
        UPDATE jobs
        SET status = CASE WHEN attempts >= max_attempts THEN 'dead' ELSE 'ready' END,
            run_after = now() + interval '1 second' * power(2, attempts),
            locked_by = NULL, locked_until = NULL, last_error = ?
        WHERE id = ? AND locked_by = ?""";

    private final String url, name;
    JobWorker(String url, String name) { this.url = url; this.name = name; }

    @Override public void run() {
        try (Connection c = DriverManager.getConnection(url)) {
            c.setAutoCommit(true);                       // each statement is its own short transaction
            while (!Thread.currentThread().isInterrupted()) {
                Long id = null;
                String payload = null;
                try (PreparedStatement ps = c.prepareStatement(CLAIM)) {
                    ps.setString(1, name);
                    try (ResultSet rs = ps.executeQuery()) {
                        if (rs.next()) { id = rs.getLong(1); payload = rs.getString(2); }
                    }
                }
                if (id == null) { Thread.sleep(200); continue; }   // queue empty: back off a little
                try {
                    handle(payload);                                // external work: no transaction open here
                    finish(c, id);                                  // effect + ack in ONE transaction
                } catch (Exception e) {
                    try (PreparedStatement ps = c.prepareStatement(FAIL)) {
                        ps.setString(1, String.valueOf(e.getMessage())); ps.setLong(2, id); ps.setString(3, name);
                        ps.executeUpdate();
                    }
                }
            }
        } catch (SQLException e) {
            throw new RuntimeException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    /** Record the result and mark the job done atomically; roll both back if the lease was lost. */
    private void finish(Connection c, long id) throws SQLException {
        c.setAutoCommit(false);
        try (PreparedStatement r = c.prepareStatement(RESULT); PreparedStatement d = c.prepareStatement(DONE)) {
            r.setLong(1, id); r.setString(2, name); r.executeUpdate();
            d.setLong(1, id); d.setString(2, name);
            if (d.executeUpdate() == 1) c.commit();
            else { c.rollback(); System.err.println(name + ": lost lease on job " + id); }
        } catch (SQLException e) {
            c.rollback();
            throw e;
        } finally {
            c.setAutoCommit(true);
        }
    }

    /** External work (e.g. the email, sent with idempotency key receipt:<order>). May run twice if a lease expires. */
    void handle(String payload) throws Exception {
        // e.g. mailer.send(payload, idempotencyKey)
    }

    public static void main(String[] args) throws InterruptedException {
        String url = args.length > 0 ? args[0] : "jdbc:postgresql://localhost:5432/postgres?user=postgres";
        int n = args.length > 1 ? Integer.parseInt(args[1]) : 16;
        Thread[] ts = new Thread[n];
        for (int i = 0; i < n; i++) (ts[i] = new Thread(new JobWorker(url, "w" + ProcessHandle.current().pid() + "-" + i))).start();
        for (Thread t : ts) t.join();
    }
}`;

const JOBS_HEAD = ["id", "order", "status", "attempts", "locked_by", "row lock"];

function QueueBody() {
  return (
    <>
      <Scenario
        title="Receipts must go out, exactly once, even when workers crash"
        cast={[
          ["jobs", "one row per task: 'send the receipt for order 501 to asha@example.com'"],
          ["orders 501, 502, 503", "Asha's, Ravi's and Meera's purchases, each needing a receipt email"],
          ["worker-A, worker-B, worker-C", "Java threads (in two JVMs) that claim and run jobs"],
          ["kill -9", "the chaos test: a whole JVM is killed (SIGKILL: no cleanup, no finally blocks) mid-job every 10 seconds"],
          ["dead", "the dead-letter state: jobs that failed max_attempts times wait for a human"],
        ]}
      >
        <p>
          The checkout must not wait for the email server, so it inserts a job and returns. A pool of workers sends the receipts.
          You'll build this queue on plain Postgres: first the naive version that sends Asha two receipts, then a correct one with{" "}
          <code>FOR UPDATE SKIP LOCKED</code>, a lease, retries with backoff, a dead-letter state and idempotency keys. Every SQL
          step below ran on Postgres 18 with two concurrent psql sessions; the Java worker compiles against plain JDBC.
        </p>
      </Scenario>

      <h2>Why a queue in Postgres?</h2>
      <p>
        A dedicated broker (Kafka, RabbitMQ, SQS) is the classic answer. A Postgres table is often better for a small team: one
        less system to run, and the job can be inserted <em>in the same transaction</em> as the order, so you never get an order
        without a receipt job or a job for an order that rolled back. It stops being the right tool at very high rates (tens of
        thousands of jobs per second) or when you need fan-out streams; libraries like Oban (Elixir), Solid Queue (Rails) and
        River (Go) are built on the same <code>SKIP LOCKED</code> idea as below.
      </p>
      <Code
        id="q-schema"
        file="queue.sql"
        code={Q_SCHEMA}
        output={` id |     kind     | order_no | status
----+--------------+----------+--------
  1 | send_receipt | 501      | ready
  2 | send_receipt | 502      | ready
  3 | send_receipt | 503      | ready`}
        note="The partial index (Designing indexes, Tier 1) covers only jobs that can still be claimed, so it stays small even after millions of done jobs."
      />

      <h2>Version 1: the naive claim double-processes</h2>
      <p>Each worker reads the oldest ready job, then marks it running. Two workers, half a second apart:</p>
      <Compare>
        <Side kind="bad" title="worker-A">
          <Code id="q-naive-a" file="psql (A)" code={`BEGIN;
SELECT id FROM jobs WHERE status = 'ready' ORDER BY id LIMIT 1;
-- (sends the email...)
UPDATE jobs SET status = 'running', locked_by = 'worker-A' WHERE id = 1;
COMMIT;`} output={` id
----
  1
UPDATE 1`} />
        </Side>
        <Side kind="bad" title="worker-B, 0.5 s later">
          <Code id="q-naive-b" file="psql (B)" code={`BEGIN;
SELECT id FROM jobs WHERE status = 'ready' ORDER BY id LIMIT 1;
-- (sends the email...)
UPDATE jobs SET status = 'running', locked_by = 'worker-B' WHERE id = 1;
COMMIT;`} output={` id
----
  1
UPDATE 1`} />
        </Side>
      </Compare>
      <p>
        Both picked job 1: Asha gets two receipts, and the final row says only worker-B ran it. A plain SELECT takes no lock, and
        under READ COMMITTED (<a href="#/dbms/isolation">Isolation levels and anomalies</a>) both see the job as ready. It is
        the same check-then-act bug as the double-booked seat in the{" "}
        <a href="#/dbms/seat-booking">seat-booking project</a>.
      </p>
      <Flow
        caption={<>The naive interleaving.</>}
        chart={`sequenceDiagram
  participant A as worker-A
  participant DB as jobs table
  participant B as worker-B
  A->>DB: SELECT oldest ready job
  DB-->>A: job 1
  B->>DB: SELECT oldest ready job
  DB-->>B: job 1 (still ready)
  A->>A: email Asha
  B->>B: email Asha again
  A->>DB: UPDATE job 1 running
  B->>DB: UPDATE job 1 running`}
      />

      <h2>Version 2: FOR UPDATE works, but workers queue up</h2>
      <p>
        <code>SELECT … FOR UPDATE</code> locks the row it returns (the pessimistic lock, fix 1 of the seat-booking project). Now
        worker-B, asking for the oldest ready job, finds job 1 locked and <em>waits</em> for worker-A to finish:
      </p>
      <Code
        id="q-forupdate"
        file="psql (B, while A holds job 1 for 3 s)"
        code={`\\timing on
BEGIN;
SELECT id FROM jobs WHERE status = 'ready' ORDER BY id LIMIT 1 FOR UPDATE;
COMMIT;`}
        output={` id
----
  2

Time: 2267.162 ms (00:02.267)`}
        note="Correct (B got job 2 after A's commit made job 1 'running') but B sat idle for 2.3 s. With 32 workers, they all line up behind one row: the queue is serial."
      />

      <h2>Version 3: FOR UPDATE SKIP LOCKED</h2>
      <p>
        <code>SKIP LOCKED</code> (one line in the lock-tools table of{" "}
        <a href="#/dbms/production">Postgres in production</a>) tells Postgres: if a row is locked by someone else, pretend
        it isn't there and take the next one. Combined with a <strong>lease</strong> (a claim that expires on its own:{" "}
        <code>locked_until</code>), this is the whole trick. The claim is a single statement:
      </p>
      <Stepper code="q-claim" after={<Code id="q-claim" file="claim.sql" code={Q_CLAIM} />}>
        <Step line="7-10" caption={<>worker-A and worker-B run the claim at the same moment. Each subquery walks <code>jobs_claim_idx</code> in <code>run_after, id</code> order: candidates are jobs 1, 2, 3, all ready.</>}>
          <Rows head={JOBS_HEAD} rows={[[1, 501, "ready", 0, null, ""], [2, 502, "ready", 0, null, ""], [3, 503, "ready", 0, null, ""]]} />
        </Step>
        <Step line="11-12" caption={<>worker-A gets there first and row-locks job 1. worker-B reaches job 1, sees the lock and, instead of waiting, <b>skips</b> it; it locks job 2. No waiting, no duplicate.</>}>
          <Rows head={JOBS_HEAD} rows={[[1, 501, "ready", 0, null, "locked by A"], [2, 502, "ready", 0, null, "locked by B"], [3, 503, "ready", 0, null, ""]]} hl={[1, 2]} />
        </Step>
        <Step line="1-5" caption={<>Each UPDATE marks its job running, counts the attempt, and writes a <b>lease</b>: <code>locked_by</code> plus <code>locked_until = now() + 30 s</code>.</>}>
          <Rows head={JOBS_HEAD} rows={[[1, 501, "running", 1, "worker-A", "locked by A"], [2, 502, "running", 1, "worker-B", "locked by B"], [3, 503, "ready", 0, null, ""]]} hl={[1, 2]} />
        </Step>
        <Step line="14" caption={<>RETURNING hands each worker its job and the transaction commits, releasing the row locks within milliseconds. From now on the <b>lease</b>, not a lock or an open transaction, protects the job while the email is sent.</>}>
          <Rows head={JOBS_HEAD} rows={[[1, 501, "running", 1, "worker-A", ""], [2, 502, "running", 1, "worker-B", ""], [3, 503, "ready", 0, null, ""]]} />
        </Step>
      </Stepper>
      <Code
        id="q-skip"
        file="two psql sessions (A holds its transaction open for 3 s)"
        code={`-- A:  \\set worker worker-A   BEGIN;  \\i claim.sql   (3 s)   COMMIT;
-- B:  \\set worker worker-B   BEGIN;  \\i claim.sql   COMMIT;    (0.7 s after A)`}
        output={`-- A
 id | order_no | attempts | locked_by
----+----------+----------+-----------
  1 | 501      |        1 | worker-A

-- B
 id | order_no | attempts | locked_by
----+----------+----------+-----------
  2 | 502      |        1 | worker-B
Time: 1.198 ms`}
        note="Real run: while A still held job 1's lock, B got job 2 in 1.2 ms instead of waiting 2.3 s."
      />

      <h2>Leases, crashes, retries and the dead-letter state</h2>
      <p>
        A worker can die at any moment (<code>kill -9</code>, the OS killing it for using too much memory, a deploy). Because the
        claim committed, its job stays <code>running</code>; once <code>locked_until</code> passes, the claim query's second
        condition makes it claimable again. When a worker finishes, it marks the job done <em>only if it still holds the
        lease</em> (<code>locked_by</code> check): this is a <strong>fencing</strong> check that stops a worker that paused past
        its lease from overwriting a newer owner. It is the same idea as fencing the old primary in{" "}
        <a href="#/dbms/replication">Replication</a>: an owner whose time ran out must not be able to write.
      </p>
      <Callout kind="tip" title="The robust form: a fencing token that only goes up">
        <p>
          <code>locked_by</code> has a hole: if worker w1 loses its lease, and later w1 (a new thread with the same name) claims
          the same job again, the old, paused thread still matches <code>locked_by = 'w1'</code>. The fix is a number that grows
          with every claim. The claim already does <code>attempts = attempts + 1</code> and returns it, so <code>attempts</code>{" "}
          is that number: a <strong>fencing token</strong>.
        </p>
        <p>
          Keep the value the claim returned (say 3) and ack with <code>WHERE id = ? AND attempts = 3 AND status = 'running'</code>.
          Any later claim has made it 4 or more, so a late worker from claim 3 matches 0 rows, whatever its name. The same idea
          protects an external system: pass the token along, and have it refuse any write carrying a token lower than one it has
          already seen.
        </p>
      </Callout>
      <Code
        id="q-lease"
        file="lease.sql"
        code={Q_LEASE}
        output={`UPDATE 1
 id | order_no | attempts | locked_by
----+----------+----------+-----------
  1 | 501      |        2 | worker-C

UPDATE 0
UPDATE 1
 id | status | attempts | retry_in
----+--------+----------+----------
  1 | ready  |        2 | 00:00:04

INSERT 0 0
 id | status | attempts | locked_by |  last_error
----+--------+----------+-----------+--------------
  1 | ready  |        2 |           | SMTP timeout
  2 | done   |        1 | worker-B  |
  3 | ready  |        0 |           |`}
        note="worker-C reclaimed job 1 (attempt 2). worker-A's late 'done' matched nothing: UPDATE 0. The failure scheduled a retry in 2² = 4 s. The duplicate receipt for order 503 was ignored: INSERT 0 0."
      />
      <Flow
        caption={<>The life of one job.</>}
        chart={`stateDiagram-v2
  [*] --> ready: INSERT (idempotency key)
  ready --> running: claim with SKIP LOCKED, lease 30 s
  running --> done: handler ok and locked_by still mine
  running --> ready: failed, attempts below max, run_after = now + 2^attempts s
  running --> dead: failed max_attempts times
  running --> running: lease expired, another worker reclaims
  done --> [*]
  dead --> ready: a human fixes and re-queues`}
      />
      <Points>
        <li>
          <strong>Exponential backoff</strong>: 2, 4, 8, 16 s… gives a flaky email server time to recover. Add random jitter so 1,000
          failed jobs don't all retry in the same second.
        </li>
        <li>
          <strong>Dead letter</strong>: after <code>max_attempts</code>, park the job as <code>dead</code> with <code>last_error</code>{" "}
          for a human (or an alert), instead of retrying a poison message forever.
        </li>
      </Points>

      <h2>Idempotency: why "exactly once" is really "at least once + no double effect"</h2>
      <p>
        No queue can guarantee a job <em>runs</em> exactly once: a worker can send the email and die before marking the job done;
        after the lease expires, another worker sends it again. What you can guarantee is that the <strong>effect</strong> happens
        once:
      </p>
      <Points>
        <li>
          <strong>Database effects</strong>: do the effect and mark the job done in <em>one transaction</em>, with the lease check:{" "}
          <code>INSERT INTO results … ON CONFLICT (job_id) DO NOTHING</code> plus the <code>UPDATE jobs … WHERE id = ? AND
          locked_by = ?</code>. Commit only if the UPDATE matched 1 row; if it matched 0 (the lease was lost), roll back, so the
          effect disappears too.
        </li>
        <li>
          <strong>External effects</strong> (email, payment): send an idempotency key (<code>receipt:501</code>) that the provider
          de-duplicates, as payment APIs do.
        </li>
        <li>
          <strong>Enqueue</strong>: the <code>UNIQUE idempotency_key</code> makes a double-clicked "Pay" create one job.
        </li>
      </Points>

      <p>Here is that transaction for real, including a worker that lost its lease:</p>
      <Code
        id="q-finish"
        file="finish.sql"
        code={`CREATE TABLE results (job_id bigint PRIMARY KEY, done_by text, at timestamptz DEFAULT now());
-- worker-A claimed job 1 (claim.sql) and finishes it: effect + ack together
BEGIN;
INSERT INTO results (job_id, done_by) VALUES (1, 'worker-A') ON CONFLICT (job_id) DO NOTHING;
UPDATE jobs SET status = 'done', locked_until = NULL
WHERE id = 1 AND locked_by = 'worker-A' AND status = 'running';
COMMIT;
-- worker-B claimed job 2, its lease expired, worker-C reclaimed it; then B wakes up:
BEGIN;
INSERT INTO results (job_id, done_by) VALUES (2, 'worker-B') ON CONFLICT (job_id) DO NOTHING;
UPDATE jobs SET status = 'done', locked_until = NULL
WHERE id = 2 AND locked_by = 'worker-B' AND status = 'running';
ROLLBACK;            -- the UPDATE matched 0 rows: lease lost, undo the effect too
SELECT * FROM results;
SELECT id, status, attempts, locked_by FROM jobs ORDER BY id;`}
        output={`BEGIN
INSERT 0 1
UPDATE 1
COMMIT
BEGIN
INSERT 0 1
UPDATE 0
ROLLBACK

 job_id | done_by  |                at
--------+----------+----------------------------------
      1 | worker-A | 2026-11-28 14:33:40.151045+05:30

 id | status  | attempts | locked_by
----+---------+----------+-----------
  1 | done    |        1 | worker-A
  2 | running |        2 | worker-C
  3 | ready   |        0 |`}
        note="Run on a fresh copy of the 3-job queue (the claim steps' own output is omitted). worker-B's result row vanished with the rollback; job 2 belongs to worker-C, whose own finish will insert the one result."
      />

      <h2>The worker in Java (JDBC)</h2>
      <Code
        id="q-java"
        file="JobWorker.java"
        code={Q_JAVA}
        note="Compiled with javac -Xlint:all on JDK 26 (it only needs java.sql). finish() is the transaction above. Running it needs the PostgreSQL JDBC driver jar on the classpath, which we didn't download here, so it was not run against a database."
      />
      <Callout kind="warn" title="Never hold a transaction open while doing the work">
        <p>
          The tempting design (BEGIN, claim FOR UPDATE, send the email, COMMIT) holds a row lock and an open transaction for the
          whole email call. That pins one connection per in-flight job and, worse, holds back VACUUM for the whole database (you saw that
          in <a href="#/dbms/production">Postgres in production</a>; the mechanism is in <a href="#/dbms/cc-recovery">Concurrency control and recovery internals</a>). The lease design keeps every transaction a few milliseconds long.
        </p>
      </Callout>

      <h2>The idle-in-transaction effect, measured</h2>
      <p>
        Every UPDATE of a job leaves the old row version behind, dead (MVCC, from{" "}
        <a href="#/dbms/acid-internals">How ACID is implemented</a>), so done jobs leave dead versions and dead entries in{" "}
        <code>jobs_claim_idx</code> until VACUUM runs (<a href="#/dbms/production">Postgres in production</a>). Normally
        Postgres marks those index entries as dead the first time a scan passes them, so later claims skip them cheaply. But if
        any session sits <em>idle in transaction</em>, its snapshot might still need those old versions, so they can't be
        marked, and every claim walks over all of them. (The exact rule, a horizon called <code>backend_xmin</code>, comes in{" "}
        <a href="#/dbms/cc-recovery">Concurrency control and recovery internals</a>; for now, "an open transaction keeps old
        versions alive" is enough.) We marked 50,000 jobs done while a forgotten <code>BEGIN; SELECT txid_current();</code>{" "}
        session stayed open:
      </p>
      <Compare>
        <Side kind="bad" title="idle-in-transaction session open">
          <Code id="q-idle" file="EXPLAIN (ANALYZE) of the claim's SELECT" lang="text" code={`Limit (actual rows=1.00 loops=1)
  Buffers: shared hit=899
  ->  LockRows (actual rows=1.00 loops=1)
        ->  Index Scan using jobs_claim_idx on jobs (actual rows=1.00 loops=1)
              Index Searches: 1
              Buffers: shared hit=898
Execution Time: 2.227 ms`} />
        </Side>
        <Side kind="good" title="after it committed">
          <Code id="q-noidle" file="same query" lang="text" code={`Limit (actual rows=1.00 loops=1)
  Buffers: shared hit=195
  ->  LockRows (actual rows=1.00 loops=1)
        ->  Index Scan using jobs_claim_idx on jobs (actual rows=1.00 loops=1)
              Index Searches: 1
              Buffers: shared hit=194
Execution Time: 0.241 ms`} />
        </Side>
      </Compare>
      <p>
        <em>Real PG18 output, trimmed to the interesting lines.</em> <code>Buffers: shared hit</code> counts the 8 KB pages the
        claim touched in Postgres's memory (as in <a href="#/dbms/explain">Reading EXPLAIN</a>): 899 pages instead of 195 to
        find one job. 9× slower per claim with one idle session, and it grows with every job processed. Fix: <code>ALTER SYSTEM SET idle_in_transaction_session_timeout = '30s'</code> (or per role) and
        regular <code>VACUUM</code> of the jobs table (autovacuum with a low <code>autovacuum_vacuum_scale_factor</code> for it).
      </p>

      <h2>Acceptance criteria (from the roadmap)</h2>
      <Table
        head={["test", "how to run it", "pass when"]}
        rows={[
          ["naive version double-processes", "run version 1 with 8 workers on 1,000 jobs, count deliveries per job", "some job_id appears twice in your delivery log"],
          ["200k jobs, 32 workers, 2 JVMs, kill -9 every 10 s", "2 JVMs × 16 threads; a script kills a JVM every 10 s and restarts it; finish() inserts into results in the same transaction as the DONE update", <><code>SELECT count(*) FROM results</code> = 200,000 (the primary key already rules out duplicates), every job done, and <code>SELECT count(*) FROM jobs WHERE attempts &gt; 1</code> &gt; 0, which proves crashed jobs really were reclaimed</>],
          ["throughput vs pool size", "repeat with 4, 8, 16, 64 connections; record jobs/s", "a chart, and you can explain the knee"],
          ["idle-in-transaction slows claims", "open BEGIN; SELECT 1; in psql and leave it; watch claim latency and Buffers", "visible slowdown, gone with idle_in_transaction_session_timeout"],
        ]}
      />
      <Code
        id="q-chaos"
        file="chaos.sh (plan, not run here)"
        code={`URL='jdbc:postgresql://localhost:5432/postgres?user=postgres'
CP='.:postgresql-42.x.jar'
psql -c "INSERT INTO jobs (kind, payload) SELECT 'demo', jsonb_build_object('n', g) FROM generate_series(1, 200000) g"
java -cp "$CP" JobWorker "$URL" 16 &  java -cp "$CP" JobWorker "$URL" 16 &
while [ "$(psql -Atc 'SELECT count(*) FROM results')" -lt 200000 ]; do
  sleep 10
  kill -9 "$(pgrep -f JobWorker | head -1)"          # a whole JVM dies mid-job
  java -cp "$CP" JobWorker "$URL" 16 &               # and comes back
done
psql -c "SELECT count(*) FROM results"                          # must be 200000
psql -c "SELECT status, count(*) FROM jobs GROUP BY status"       # all done
psql -c "SELECT count(*) FROM jobs WHERE attempts > 1"            # > 0: reclaims happened"`}
        note="A plan for you to run: it needs the JDBC driver and the results table above. Expect 200000 results, every job 'done', and a non-zero count of jobs with attempts > 1."
      />
      <Callout kind="tip" title="Explaining the knee in the pool-size chart">
        <p>
          You measured this knee with pgbench in <a href="#/dbms/production">Postgres in production</a>; the queue shows the
          same shape. Throughput rises with connections until the database's CPU cores (and disk) are busy; after that, extra connections only
          add context switches and contention on the same few index pages and locks, so throughput flattens or drops while latency
          climbs. The HikariCP pool-sizing guide's rule of thumb, connections ≈ (cores × 2) + effective disks, usually lands near
          the knee: on an 8-core machine expect it around 16, and 64 to be no faster (often slower).
        </p>
      </Callout>

      <h2>Predict the output</h2>
      <Trap n={1} title="SKIP LOCKED without a lease" tag="crash" q="Your claim uses SKIP LOCKED but no locked_until; status goes ready → running. A worker is kill -9'd mid-job. What happens to its job?">
        <p>
          It stays <code>running</code> forever: nothing ever makes it claimable again. A lease (or a sweeper that resets old running
          jobs) is what turns a crash into a retry.
        </p>
      </Trap>
      <Trap n={2} title="Lease shorter than the work" tag="lease" q="The lease is 30 s, but a big PDF receipt takes 45 s to render. What happens, and what fixes it?">
        <p>
          After 30 s another worker reclaims the job, so two workers render it, and the first one's DONE update then matches nothing
          (UPDATE 0). Fix: a lease longer than the work, or a heartbeat that extends <code>locked_until</code> every 10 s while
          working; and always keep the handler idempotent.
        </p>
      </Trap>
      <Trap n={3} title="ORDER BY random()" tag="performance" q="Someone 'spreads load' by claiming with ORDER BY random() LIMIT 1 FOR UPDATE SKIP LOCKED. With 200k ready jobs, what happens?">
        <p>
          Every claim sorts all 200,000 candidate rows to pick one: a full scan per job. Keep <code>ORDER BY run_after, id</code> so
          the partial index returns the first row immediately; SKIP LOCKED already spreads workers across rows.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="mid" q="How would you build a reliable job queue on Postgres?">
        <p>
          <b>What:</b> a jobs table with status, attempts, run_after and a lease. <b>How:</b> claim with UPDATE … WHERE id = (SELECT … FOR
          UPDATE SKIP LOCKED LIMIT 1) RETURNING, in a short transaction; work outside it; ack with a locked_by fencing check; failures
          reschedule with exponential backoff; after max attempts mark dead; idempotency keys on enqueue and idempotent handlers.{" "}
          <b>Trade-off:</b> transactional enqueue and one fewer system vs a broker's throughput and streaming features. <b>Real
          system:</b> in our PG18 run, B got job 2 in 1.2 ms while A held job 1; with plain FOR UPDATE it waited 2.3 s.
        </p>
      </QA>
      <QA level="mid" q="What does SKIP LOCKED do and why not just FOR UPDATE?">
        <p>
          <b>What:</b> a row-locking option that skips rows already locked instead of waiting. <b>How:</b> each worker's scan locks
          the first unlocked candidate; others pass over it. <b>Trade-off:</b> it gives an inconsistent view on purpose (fine for
          queues, wrong for reports); plain FOR UPDATE is consistent but serializes workers on the head of the queue. <b>Real
          system:</b> Postgres 9.5+, MySQL 8.0+, Oracle all support it; queue libraries are built on it.
        </p>
      </QA>
      <QA level="adv" q="Can a queue deliver exactly once?">
        <p>
          <b>What:</b> not in the presence of crashes: a worker can complete the effect and die before acknowledging. <b>How we get
          the effect once:</b> at-least-once delivery plus idempotency: DB effects in the same transaction as the ack (with a unique
          job_id), external effects with provider idempotency keys, enqueue de-duplicated by a unique key. <b>Trade-off:</b> every
          handler must be written to tolerate repeats. <b>Real system:</b> Kafka's "exactly-once" is the same idea inside Kafka
          (idempotent producers + transactions), not for side effects outside it.
        </p>
      </QA>

      <Callout kind="do" title="Build it (about 15 hours)">
        <p>
          Implement the queue and the Java workers (add the PostgreSQL JDBC driver with Maven or Gradle), then pass all four
          acceptance tests above: show the naive double-processing, run the 200k / 32 workers / kill -9 test to exactly 200,000
          results, chart jobs/s for pool sizes 4, 8, 16 and 64 and explain the knee, and demonstrate and fix the idle-in-transaction
          slowdown with <code>idle_in_transaction_session_timeout</code>. Background reading: the HikariCP wiki page "About Pool
          Sizing" and the Postgres docs on <code>SELECT … FOR UPDATE SKIP LOCKED</code>.
        </p>
      </Callout>

      <Recap
        items={[
          <>A plain SELECT then UPDATE double-processes; FOR UPDATE is correct but serializes workers.</>,
          <>Claim with UPDATE … WHERE id = (SELECT … FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING, in a millisecond-long transaction.</>,
          <>A lease (locked_until) turns a crashed worker into a retry; a locked_by check fences late workers.</>,
          <>Retries with exponential backoff + jitter; dead-letter after max_attempts.</>,
          <>Exactly-once effect = at-least-once delivery + idempotency (unique keys, effect and ack in one transaction).</>,
          <>Idle-in-transaction sessions make every claim scan dead entries; set idle_in_transaction_session_timeout.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You showed the naive version processing a job twice.</>,
          <>Your queue ran 200k jobs on 32 workers across 2 JVMs with a kill -9 every 10 s and ended with exactly 200,000 results.</>,
          <>You charted throughput for pool sizes 4/8/16/64 and can explain the knee.</>,
          <>You demonstrated an idle-in-transaction session slowing claims and fixed it with <code>idle_in_transaction_session_timeout</code>.</>,
        ]}
      />
    </>
  );
}

/* ======================================================================
   Capstone C2: a crash-safe key-value store (Bitcask)
   ====================================================================== */

const KV_JAVA = `import java.io.Closeable;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.CRC32;
import static java.nio.file.StandardOpenOption.*;

/** One append-only log file + an in-memory keydir. Record: crc | klen | vlen | key | value. */
public class Bitcask implements Closeable {
    public enum Sync { ALWAYS, BATCH, NEVER }

    private record Loc(long offset, int size) {}          // where the newest record for a key starts
    private static final int HEADER = 12;                 // crc(4) + klen(4) + vlen(4)
    private static final int TOMBSTONE = -1;              // vlen = -1 means "deleted"
    private static final int BATCH_EVERY = 64;            // BATCH: fsync once per 64 writes

    private final Path file;
    private final Sync sync;
    private final Map<String, Loc> keydir = new HashMap<>();
    private FileChannel log;
    private long end;                                     // where the next record goes
    private int unsynced;

    public Bitcask(Path file, Sync sync) throws IOException {
        this.file = file;
        this.sync = sync;
        this.log = FileChannel.open(file, CREATE, READ, WRITE);
        recover();
    }

    public void put(String key, String value) throws IOException { append(key, value.getBytes(StandardCharsets.UTF_8)); }
    public void delete(String key) throws IOException { append(key, null); }

    public String get(String key) throws IOException {
        Loc loc = keydir.get(key);
        if (loc == null) return null;
        ByteBuffer rec = ByteBuffer.allocate(loc.size());
        log.read(rec, loc.offset());                      // one disk seek per GET
        int klen = rec.getInt(4), vlen = rec.getInt(8);
        return new String(rec.array(), HEADER + klen, vlen, StandardCharsets.UTF_8);
    }

    private void append(String key, byte[] val) throws IOException {
        byte[] k = key.getBytes(StandardCharsets.UTF_8);
        int vlen = val == null ? TOMBSTONE : val.length;
        ByteBuffer rec = ByteBuffer.allocate(HEADER + k.length + Math.max(vlen, 0));
        rec.putInt(0).putInt(k.length).putInt(vlen).put(k);
        if (val != null) rec.put(val);
        rec.putInt(0, crc(rec.array(), 4, rec.capacity() - 4)); // CRC covers everything after itself
        rec.flip();
        while (rec.hasRemaining()) log.write(rec, end + rec.position());
        if (val == null) keydir.remove(key); else keydir.put(key, new Loc(end, rec.capacity()));
        end += rec.capacity();
        if (sync == Sync.ALWAYS || (sync == Sync.BATCH && ++unsynced >= BATCH_EVERY)) {
            log.force(false);                             // fsync: survives power loss from here on
            unsynced = 0;
        }
    }

    /** Rebuild the keydir by scanning the log; cut off a torn or corrupt tail. */
    private void recover() throws IOException {
        long pos = 0, size = log.size();
        ByteBuffer h = ByteBuffer.allocate(HEADER);
        while (pos + HEADER <= size) {
            h.clear();
            log.read(h, pos);
            int crc = h.getInt(0), klen = h.getInt(4), vlen = h.getInt(8);
            long total = HEADER + (long) klen + Math.max(vlen, 0);
            if (klen < 0 || vlen < TOMBSTONE || pos + total > size) break;   // torn: record runs past EOF
            ByteBuffer rec = ByteBuffer.allocate((int) total);
            log.read(rec, pos);
            if (crc(rec.array(), 4, (int) total - 4) != crc) break;          // corrupt bytes
            String key = new String(rec.array(), HEADER, klen, StandardCharsets.UTF_8);
            if (vlen == TOMBSTONE) keydir.remove(key); else keydir.put(key, new Loc(pos, (int) total));
            pos += total;
        }
        if (pos < size) {
            System.out.println("recovery: dropped " + (size - pos) + " bytes after offset " + pos);
            log.truncate(pos);
            log.force(true);
        }
        end = pos;
    }

    /** Copy only the newest record of each live key into a new file, then swap it in atomically. */
    public void compact() throws IOException {
        Path tmp = file.resolveSibling(file.getFileName() + ".compact");
        Map<String, Loc> fresh = new HashMap<>();
        try (FileChannel out = FileChannel.open(tmp, CREATE, TRUNCATE_EXISTING, WRITE)) {
            long pos = 0;
            for (Map.Entry<String, Loc> e : keydir.entrySet()) {
                ByteBuffer rec = ByteBuffer.allocate(e.getValue().size());
                log.read(rec, e.getValue().offset());
                rec.flip();
                while (rec.hasRemaining()) out.write(rec, pos + rec.position());
                fresh.put(e.getKey(), new Loc(pos, e.getValue().size()));
                pos += e.getValue().size();
            }
            out.force(true);
            end = pos;
        }
        log.close();
        Files.move(tmp, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        try (FileChannel dir = FileChannel.open(file.getParent(), READ)) { dir.force(true); }  // make the rename durable
        log = FileChannel.open(file, READ, WRITE);
        keydir.clear();
        keydir.putAll(fresh);
        // ponytail: one file, compaction blocks writers; real Bitcask rolls immutable files,
        // merges them in the background and writes a hint file (key -> offset) per merged file.
    }

    public int size() { return keydir.size(); }
    public long bytes() { return end; }

    @Override public void close() throws IOException {
        if (unsynced > 0) log.force(false);
        log.close();
    }

    private static int crc(byte[] b, int off, int len) {
        CRC32 c = new CRC32();
        c.update(b, off, len);
        return (int) c.getValue();
    }
}`;

const KV_DEMO = `import java.io.RandomAccessFile;
import java.nio.file.Files;
import java.nio.file.Path;

public class Demo {
    public static void main(String[] args) throws Exception {
        Path f = Files.createTempDirectory("kv").resolve("cart.log");

        try (Bitcask db = new Bitcask(f, Bitcask.Sync.ALWAYS)) {
            db.put("cart:asha", "2 x chai");
            db.put("cart:ravi", "1 x samosa");
            db.put("cart:asha", "3 x chai");          // newer value wins; old record stays in the file
            db.delete("cart:ravi");                    // tombstone
            System.out.println("asha=" + db.get("cart:asha") + "  ravi=" + db.get("cart:ravi")
                    + "  keys=" + db.size() + "  file=" + db.bytes() + " bytes");
        }

        // 1. Crash in the middle of a write: half a record at the end of the file.
        try (RandomAccessFile raf = new RandomAccessFile(f.toFile(), "rw")) {
            raf.seek(raf.length());
            raf.write(new byte[] {0x12, 0x34, 0x56, 0x78, 0, 0, 0, 9, 0, 0});  // 10 bytes of a 12-byte header
        }
        try (Bitcask db = new Bitcask(f, Bitcask.Sync.ALWAYS)) {
            System.out.println("after torn tail: asha=" + db.get("cart:asha") + "  file=" + db.bytes() + " bytes");
            db.put("cart:meera", "1 x vada pav");
        }

        // 2. A flipped byte inside the last record (bad sector, bad cable).
        try (RandomAccessFile raf = new RandomAccessFile(f.toFile(), "rw")) {
            raf.seek(raf.length() - 3);
            raf.write('X');
        }
        try (Bitcask db = new Bitcask(f, Bitcask.Sync.ALWAYS)) {
            System.out.println("after corrupt byte: meera=" + db.get("cart:meera") + "  asha=" + db.get("cart:asha"));
            db.compact();
            System.out.println("after compaction: keys=" + db.size() + "  file=" + db.bytes() + " bytes");
        }

        // 3. Throughput of the three fsync policies (20,000 puts each).
        for (Bitcask.Sync s : Bitcask.Sync.values()) {
            Path p = Files.createTempDirectory("kv").resolve("bench.log");
            long t0 = System.nanoTime();
            try (Bitcask db = new Bitcask(p, s)) {
                for (int i = 0; i < 20_000; i++) db.put("cart:" + i, "item-" + i);
            }
            double secs = (System.nanoTime() - t0) / 1e9;
            System.out.printf("%-6s %,10.0f puts/s%n", s, 20_000 / secs);
        }
    }
}`;

const KV_CRASH = `import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;
import java.util.Random;

/** Parent: start a writer, kill -9 it at a random moment, reopen, check every acknowledged write. */
public class CrashTest {
    public static void main(String[] args) throws Exception {
        if (args.length > 0 && args[0].equals("writer")) { writer(Path.of(args[1]), Integer.parseInt(args[2])); return; }
        int cycles = Integer.parseInt(args[0]);
        Path f = Files.createTempDirectory("crash").resolve("cart.log");
        Map<String, String> acked = new HashMap<>();
        Random rnd = new Random(7);
        int next = 0;
        for (int c = 1; c <= cycles; c++) {
            Process p = new ProcessBuilder("java", "-cp", System.getProperty("java.class.path"),
                    "CrashTest", "writer", f.toString(), String.valueOf(next)).start();
            BufferedReader out = new BufferedReader(new InputStreamReader(p.getInputStream()));
            long killAt = System.currentTimeMillis() + 150 + rnd.nextInt(250);
            String line;
            while (System.currentTimeMillis() < killAt && (line = out.readLine()) != null) {
                if (line.startsWith("ack ")) {                // the writer only prints after put() returned
                    int i = Integer.parseInt(line.substring(4));
                    acked.put("k" + i, "v" + i);
                    next = i + 1;
                }
            }
            p.destroyForcibly().waitFor();                    // SIGKILL: no shutdown hooks, no close()
            try (Bitcask db = new Bitcask(f, Bitcask.Sync.ALWAYS)) {
                for (Map.Entry<String, String> e : acked.entrySet())
                    if (!e.getValue().equals(db.get(e.getKey())))
                        throw new AssertionError("cycle " + c + ": lost acknowledged " + e.getKey());
            }
        }
        System.out.println(cycles + " kill -9 cycles, " + acked.size() + " acknowledged writes, 0 lost");
    }

    static void writer(Path f, int from) throws Exception {
        try (Bitcask db = new Bitcask(f, Bitcask.Sync.ALWAYS)) {
            for (int i = from; ; i++) {
                db.put("k" + i, "v" + i);
                System.out.println("ack " + i);
                System.out.flush();
            }
        }
    }
}`;

const KD_HEAD = ["key", "offset", "size"];

function KvBody() {
  return (
    <>
      <Scenario
        title="A shopping-cart store that survives being killed"
        cast={[
          ["cart.log", "one append-only file; every PUT and DELETE adds a record at the end"],
          ["keydir", "a HashMap in RAM: key → (offset, size) of its newest record"],
          ["cart:asha, cart:ravi, cart:meera", "three carts we write, overwrite, delete and corrupt"],
          ["kill -9 and power cuts", "the two kinds of crash; they lose different things"],
        ]}
      >
        <p>
          You'll build a key-value store in about 150 lines of Java, modelled on Bitcask (the storage engine Riak used). The design
          is the simplest crash-safe one there is: never modify bytes already written, only append. You'll see exactly which bytes
          land on disk for Asha's cart, recover from a write torn in half and a corrupted byte, measure the three fsync policies,
          and pass the roadmap test: 200 <code>kill -9</code> cycles without losing one acknowledged write. All code here was
          compiled and run on JDK 26.
        </p>
        <p>
          It is the <em>log-structured</em> alternative named in <a href="#/dbms/storage">Storage and the buffer pool</a>,
          and it uses ideas you already know: the append-only WAL and fsync from{" "}
          <a href="#/dbms/acid-internals">How ACID is implemented</a>, torn pages and redo-from-the-log from{" "}
          <a href="#/dbms/cc-recovery">Concurrency control and recovery internals</a>, and tombstones and compaction from
          the LSM stepper in <a href="#/dbms/scale-primer">Data at scale: a primer</a>. Here the log <em>is</em> the database.
        </p>
      </Scenario>

      <h2>The Bitcask design</h2>
      <Points>
        <li><strong>One append-only log</strong>: a PUT writes a record at the end; a DELETE writes a <em>tombstone</em> record. Old records are never touched.</li>
        <li><strong>An in-memory keydir</strong>: for every live key, the offset and size of its newest record. All keys must fit in RAM; values don't.</li>
        <li><strong>GET</strong> = one hash lookup + one disk read. <strong>PUT</strong> = one sequential append. Both are about as fast as the hardware allows.</li>
        <li><strong>Compaction</strong> rewrites only live records to reclaim space; <strong>hint files</strong> make restarts fast.</li>
      </Points>
      <Flow
        caption={<>Reads and writes in Bitcask.</>}
        chart={`flowchart LR
  PUT["put cart:asha = 3 x chai"] --> AP["append record<br/>at end of cart.log"]
  AP --> KD["keydir: cart:asha →<br/>offset 60, 29 bytes"]
  GET["get cart:asha"] --> KD2["keydir lookup"]
  KD2 --> RD["read 29 bytes<br/>at offset 60"]`}
      />

      <h2>The record format</h2>
      <p>
        Each record is <code>crc | klen | vlen | key | value</code>: a 4-byte CRC32 checksum of everything after it, the key and
        value lengths as 4-byte ints, then the bytes. A tombstone has <code>vlen = -1</code> and no value. (The real Bitcask also
        stores a timestamp; we skip it.) Here is Asha's second record in the file:
      </p>
      <Figure caption={<>The record for <code>cart:asha = "3 x chai"</code>, at offset 60 of cart.log. The keydir points at its first byte.</>}>
        <Svg w={680} h={200} label="Bitcask record layout">
          <Box x={20} y={16} w={300} h={50} tone="blue" title="keydir (HashMap in RAM)" sub={["cart:asha → (offset 60, 29 B)"]} />
          <Arrow from={[170, 66]} to={[60, 108]} tone="accent" head="accent" />
          <Box x={20} y={110} w={80} h={50} tone="amber" title="crc" sub={["4 B"]} />
          <Box x={100} y={110} w={80} h={50} title="klen" sub={["= 9"]} />
          <Box x={180} y={110} w={80} h={50} title="vlen" sub={["= 8"]} />
          <Box x={260} y={110} w={200} h={50} tone="green" title="key" sub={["cart:asha (9 B)"]} />
          <Box x={460} y={110} w={190} h={50} tone="accent" title="value" sub={["3 x chai (8 B)"]} />
          <T x={20} y={180} kind="sm" anchor="start">60</T>
          <T x={100} y={180} kind="sm">64</T>
          <T x={180} y={180} kind="sm">68</T>
          <T x={260} y={180} kind="sm">72</T>
          <T x={460} y={180} kind="sm">81</T>
          <T x={650} y={180} kind="sm" anchor="end">89</T>
          <T x={560} y={50} kind="s">CRC covers bytes 64–88</T>
        </Svg>
      </Figure>
      <p>Step through the first four writes of the demo and watch the file and the keydir:</p>
      <Stepper code="kv-ops" after={<Code id="kv-ops" file="ops.txt" code={`put    cart:asha = "2 x chai"      12 + 9 + 8  = 29 bytes at offset 0
put    cart:ravi = "1 x samosa"    12 + 9 + 10 = 31 bytes at offset 29
put    cart:asha = "3 x chai"      12 + 9 + 8  = 29 bytes at offset 60
delete cart:ravi  (tombstone)      12 + 9      = 21 bytes at offset 89   -> file is 110 bytes`} />}>
        <Step line={1} caption={<>First record at offset 0. The keydir now knows where Asha's cart lives.</>}>
          <Rows title="keydir" head={KD_HEAD} rows={[["cart:asha", 0, 29]]} note="file: 29 bytes" />
        </Step>
        <Step line={2} caption={<>Ravi's record goes right after it, at 29.</>}>
          <Rows title="keydir" head={KD_HEAD} rows={[["cart:asha", 0, 29], ["cart:ravi", 29, 31]]} note="file: 60 bytes" />
        </Step>
        <Step line={3} caption={<>Asha changes her cart. Nothing is overwritten: a new record is appended at 60 and the keydir moves to it. The record at 0 is now garbage, still on disk.</>}>
          <Rows title="keydir" head={KD_HEAD} rows={[["cart:asha", 60, 29], ["cart:ravi", 29, 31]]} hl={[1]} note="file: 89 bytes (29 of them dead)" />
        </Step>
        <Step line={4} caption={<>Deleting Ravi's cart appends a tombstone and removes the key from the keydir. The demo printed <code>keys=1 file=110 bytes</code>: only 29 of the 110 bytes are live.</>}>
          <Rows title="keydir" head={KD_HEAD} rows={[["cart:asha", 60, 29]]} note="file: 110 bytes; live: 29" />
        </Step>
      </Stepper>

      <h2>The code</h2>
      <Code id="kv-java" file="Bitcask.java" code={KV_JAVA} note="Compiled with javac -Xlint:all on JDK 26, no warnings." />

      <h2>Recovery: rebuild the keydir, cut off the torn tail</h2>
      <p>
        On startup the keydir is empty, so <code>recover()</code> scans the file from the start, re-checks every record's CRC and
        rebuilds the keydir. A crash in the middle of a write leaves a <strong>torn record</strong> at the end: a header with no
        body, or a body whose CRC doesn't match. Everything after the last good record is cut off. This is safe because only the
        tail can be torn in an append-only file, and a torn record was never acknowledged (the PUT hadn't returned yet).
      </p>
      <Flow
        caption={<>recover() on the demo's file after the torn write (110 good bytes + 10 bytes of a half-written header).</>}
        chart={`flowchart TD
  S["pos = 0, file = 120 bytes"] --> R1["record at 0: CRC ok, asha"]
  R1 --> R2["29: CRC ok, ravi"]
  R2 --> R3["60: CRC ok, asha (newer)"]
  R3 --> R4["89: tombstone ravi"]
  R4 --> R5{"110: 12-byte header,<br/>only 10 bytes left"}
  R5 -- "torn" --> TR["truncate file to 110<br/>keydir = asha → 60"]`}
      />
      <Code
        id="kv-demo"
        file="Demo.java"
        code={KV_DEMO}
        output={`asha=3 x chai  ravi=null  keys=1  file=110 bytes
recovery: dropped 10 bytes after offset 110
after torn tail: asha=3 x chai  file=110 bytes
recovery: dropped 34 bytes after offset 110
after corrupt byte: meera=null  asha=3 x chai
after compaction: keys=1  file=29 bytes
ALWAYS        306 puts/s
BATCH      15,345 puts/s
NEVER     466,666 puts/s`}
        note="Real run on an Apple-silicon Mac. Meera's 34-byte record (12 + 10 + 12) had one byte flipped; its CRC failed, so recovery dropped it. Compaction kept only Asha's 29-byte record. Throughput varies a lot between runs on a laptop: an earlier run of the same code gave 162 / 7,701 / 379,343 puts/s. The ratios (tens of times per step) are what to remember."
      />
      <Callout kind="warn" title="Corruption in the middle of the file">
        <p>
          Our <code>recover()</code> stops at the first bad record, so a flipped byte in the <em>middle</em> would also drop every
          good record after it. Real Bitcask limits the damage: files are rolled at a fixed size and become immutable, and a bad
          record can be skipped (losing one key) when the next header is still readable. Know which choice you made and why.
        </p>
      </Callout>

      <h2>fsync policies: what each one can lose</h2>
      <p>
        <code>write()</code> only copies bytes into the operating system's page cache; <code>fsync</code> (<code>FileChannel.force</code>
        ) waits until the device has them. The policy decides when you pay for that:
      </p>
      <Table
        head={["policy", "when it fsyncs", "measured (this Mac)", "lost on a power cut"]}
        rows={[
          ["ALWAYS", "after every put, before returning", "306 puts/s", "nothing that was acknowledged"],
          ["BATCH (64)", "after every 64th put", "15,345 puts/s", "up to 63 acknowledged puts"],
          ["NEVER", "never; the OS writes back when it likes", "466,666 puts/s", "every put the OS hadn't written yet (Linux flushes dirty pages after ~30 s by default)"],
        ]}
      />
      <Callout kind="tip" title="Group commit: ALWAYS safety at BATCH speed">
        <p>
          Let many concurrent writers append, then do <em>one</em> fsync for all of them and acknowledge them together. Nobody is
          acknowledged before their bytes are durable, yet the fsync cost is shared. Postgres does this for WAL (several backends'
          commits ride on one flush: 16 clients gave 13× the commits per second in{" "}
          <a href="#/dbms/acid-internals">How ACID is implemented</a>), and it's the right "batch" design for a server with
          many clients.
        </p>
      </Callout>
      <Callout kind="trap" title="kill -9 is not a power cut">
        <p>
          When a process is killed, bytes it already passed to <code>write()</code> are still in the OS page cache and reach the disk
          anyway. So a <code>kill -9</code> test checks your <strong>recovery logic</strong> (torn records, a half-built keydir), not
          your fsync policy: even NEVER would pass it. To test fsync, simulate a power cut: have the writer print the file length
          after each fsync, and after killing it, truncate the file to a random length between the last synced length and the end
          before reopening. (Or run it in a VM and pull the virtual plug.)
        </p>
      </Callout>

      <h2>The roadmap test: 200 kill -9 cycles</h2>
      <p>
        A parent process starts a writer, reads its "ack i" lines (printed only after <code>put</code> returned), kills it with{" "}
        <code>SIGKILL</code> at a random moment, reopens the store and checks every acknowledged key. 200 times.
      </p>
      <Code
        id="kv-crash"
        file="CrashTest.java"
        code={KV_CRASH}
        output={`$ time java -cp . CrashTest 200
200 kill -9 cycles, 12714 acknowledged writes, 0 lost
java -cp . CrashTest 200  21.00s user 6.46s system 45% cpu 59.941 total`}
        note="Real run: about 64 acknowledged writes per cycle before the kill (fsync-always is slow on this Mac), and every one survived."
      />
      <Flow
        caption={<>One cycle of the crash test.</>}
        chart={`sequenceDiagram
  participant T as CrashTest (parent)
  participant W as writer process
  participant F as cart.log
  T->>W: start (from key k5000)
  W->>F: append k5000, fsync
  W-->>T: ack 5000
  W->>F: append k5001 (half written)
  T->>W: SIGKILL
  T->>F: reopen: recover() drops the torn tail
  T->>T: check k0 .. k5000 all present`}
      />

      <h2>Compaction and hint files</h2>
      <p>
        The log only grows: every overwrite and delete leaves garbage (81 of our 110 bytes). <strong>Compaction</strong> (Bitcask
        calls it <em>merge</em>) copies only the records the keydir points to into a new file and swaps it in. Real Bitcask never
        stops writers for this: the active file is rolled at a size limit, older files are immutable, and a background merge
        rewrites them. For each merged file it also writes a <strong>hint file</strong>: just (key, offset, size) per record, no
        values. On restart, reading the small hint files rebuilds the keydir in seconds instead of scanning gigabytes of values.
      </p>
      <p>
        One subtle line in <code>compact()</code>: after the atomic rename, it fsyncs the <em>directory</em>. A rename changes the
        directory, not the file, and the directory's new entry can still be lost in a power cut until the directory itself is
        fsynced; after a reboot, the old 110-byte file could reappear.
      </p>
      <Flow
        caption={<>Compaction of the demo file: 110 bytes in, 29 bytes out.</>}
        chart={`flowchart LR
  OLD["cart.log 110 B<br/>asha v1 · ravi · asha v2 · tombstone"] --> M["merge: keep only<br/>what keydir points to"]
  M --> NEW["cart.log.compact 29 B<br/>asha v2"]
  M --> H["hint file<br/>cart:asha → 0, 29"]
  NEW --> SW["fsync, atomic rename<br/>over cart.log"]`}
      />

      <h2>Predict the output</h2>
      <Trap n={1} title="Record size" tag="format" q={<>How many bytes does <code>put("cart:meera", "1 x vada pav")</code> add, and how many does <code>delete("cart:meera")</code> add?</>}>
        <p>
          Put: 12 (header) + 10 (<code>cart:meera</code>) + 12 (<code>1 x vada pav</code>) = <strong>34 bytes</strong>, matching the
          34 bytes recovery dropped. Delete: a tombstone, 12 + 10 = <strong>22 bytes</strong>.
        </p>
      </Trap>
      <Trap n={2} title="Restart time" tag="recovery" q="The store holds 50 million keys in a 200 GB log with no hint files. How long does a restart take, and why?">
        <p>
          It must read all 200 GB to rebuild the keydir: at 1 GB/s that's over 3 minutes of downtime per restart. Hint files (keys
          and offsets only) shrink that to reading a few GB; compaction also shrinks the log itself.
        </p>
      </Trap>
      <Trap n={3} title="Too many keys" tag="design limit" q="What's the main limit of the Bitcask design for, say, 2 billion small keys?">
        <p>
          The keydir must hold every key in RAM: 2 billion keys × (key + offset + map overhead, easily 60+ bytes in Java) is over
          120 GB. That's why LSM trees (LevelDB, RocksDB) keep a sparse index and sorted files on disk instead.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="mid" q="Describe the Bitcask storage design and its trade-offs.">
        <p>
          <b>What:</b> an append-only log of key-value records plus an in-memory hash map from key to file offset. <b>How:</b> PUT
          appends and updates the map; GET is one lookup and one read; DELETE appends a tombstone; compaction rewrites live records;
          hint files speed up restarts. <b>Trade-off:</b> very fast, simple and crash-safe, but all keys must fit in RAM and range
          scans are impossible (hash map, not sorted). <b>Real system:</b> Riak's default backend; the same log-plus-index idea is
          the first chapter of LSM trees.
        </p>
      </QA>
      <QA level="mid" q="What does fsync guarantee, and what do the three fsync policies lose?">
        <p>
          <b>What:</b> fsync returns once the file's data is on stable storage. <b>How:</b> ALWAYS fsyncs before acknowledging each
          write; BATCH every N writes or T ms; NEVER leaves it to the OS. <b>Trade-off:</b> ALWAYS loses nothing acknowledged but was
          306 puts/s here; BATCH loses up to N − 1 acked writes on power loss (15,345/s); NEVER loses seconds of writes (466,666/s).
          Group commit gets ALWAYS's guarantee with batched fsyncs. <b>Real system:</b> Postgres <code>synchronous_commit</code>,
          Redis <code>appendfsync always / everysec / no</code>.
        </p>
      </QA>
      <QA level="adv" q="How do you make recovery correct after a crash in the middle of a write?">
        <p>
          <b>What:</b> the last record may be torn (partially written). <b>How:</b> checksum every record (CRC over lengths, key and
          value), scan on startup, stop at the first record that runs past EOF or fails its CRC, truncate there and fsync; never
          acknowledge a write before its bytes (and fsync, under ALWAYS) are complete. <b>Trade-off:</b> a mid-file corruption either
          loses the rest of that file or needs skip-and-resync logic. <b>Real system:</b> our recover() dropped a 10-byte torn header
          and a CRC-failed 34-byte record; Postgres WAL records carry CRCs and the replay stops at the first invalid one in the same
          way.
        </p>
      </QA>

      <Callout kind="do" title="Build it (about 20 hours)">
        <p>
          Read the <a href="https://riak.com/assets/bitcask-intro.pdf">Bitcask paper</a> (6 pages). Extend the skeleton: multiple
          files with a size limit, a background merge that writes hint files, a timestamp field, and the power-cut simulation from
          the trap above. Then pass the roadmap's acceptance tests: 200 random <code>kill -9</code> / restart cycles lose no write
          acknowledged under fsync-always; a CRC catches a corrupted byte; and you report ops/s for the three fsync policies on your
          machine. Keep the store: <a href="#/os/capstone-server">capstone C3</a> (in the OS course) puts a network server
          in front of it.
        </p>
      </Callout>

      <Recap
        items={[
          <>Bitcask = append-only log + in-memory keydir (key → offset, size). GET is one read, PUT one append.</>,
          <>Record = crc | klen | vlen | key | value; a tombstone has vlen = −1.</>,
          <>Recovery scans from the start, checks CRCs, rebuilds the keydir and truncates the torn tail.</>,
          <>fsync ALWAYS / BATCH / NEVER trade throughput (306 / 15,345 / 466,666 puts/s here) against writes lost on power loss; group commit gets both.</>,
          <>kill -9 tests recovery logic; only a simulated power cut tests the fsync policy.</>,
          <>Compaction reclaims garbage; hint files make restarts fast; all keys must fit in RAM.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>Your store survives 200 random <code>kill -9</code> / restart cycles with zero lost acknowledged writes under fsync-always.</>,
          <>A test flips one byte in the file and your CRC check catches it on restart.</>,
          <>You measured and reported ops/s for ALWAYS, BATCH and NEVER, and can say what each loses on a power cut.</>,
          <>You can explain why kill -9 doesn't test fsync, and how you'd simulate a power cut instead.</>,
        ]}
      />
    </>
  );
}

export const DBMS_DISTRIBUTED: CoreLesson[] = [
  {
    id: "replication",
    title: "Replication",
    module: "T-1 · Replication & sharding",
    step: "T-1",
    tier: 2,
    lede: "Build a Postgres primary and replica, catch a user's own post vanishing because of replication lag, force a split brain, and learn quorums for leaderless stores.",
    Body: ReplicationBody,
  },
  {
    id: "sharding",
    title: "Partitioning and sharding",
    module: "T-1 · Replication & sharding",
    step: "T-1",
    tier: 2,
    lede: "Split a table by key for real with Postgres partitioning, watch partition pruning, meet the celebrity hotspot, and trace which keys move when a server joins a consistent-hashing ring.",
    Body: ShardingBody,
  },
  {
    id: "consistency",
    title: "Consistency, CAP and consensus",
    module: "T-9 · Consistency & caching",
    step: "T-9",
    tier: 2,
    lede: "What 'consistent' really means, CAP stated precisely with PACELC, a two-phase commit that freezes a seat in Postgres, Raft walked entry by entry, and why wall clocks can't order events.",
    Body: ConsistencyBody,
  },
  {
    id: "caching",
    title: "Caching in front of a database",
    module: "T-9 · Consistency & caching",
    step: "T-9",
    tier: 2,
    lede: "Cache-aside and its cousins, TTLs and Redis basics, then two real failure modes: the stale-set race (reproduced with two Java threads and fixed with leases) and the thundering herd.",
    Body: CachingBody,
  },
  {
    id: "capstone-queue",
    title: "Capstone C1: a job queue on Postgres",
    module: "T-2 · Capstone: job queue",
    step: "T-2",
    tier: 2,
    lede: "Build a reliable job queue on plain Postgres: watch the naive version double-process, fix it with FOR UPDATE SKIP LOCKED and a lease, add backoff, a dead-letter state and idempotency, and measure what an idle transaction does to it.",
    Body: QueueBody,
  },
  {
    id: "capstone-kv",
    title: "Capstone C2: a crash-safe key-value store",
    module: "T-7 · Capstone: KV store",
    step: "T-7",
    tier: 2,
    lede: "A Bitcask-style store in 150 lines of Java: append-only log, in-memory keydir, CRC-checked records, torn-tail recovery, three fsync policies measured, and 200 kill -9 cycles with zero lost writes.",
    Body: KvBody,
  },
];
