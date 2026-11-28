import { Arrow, Box, Callout, Code, Compare, Deep, Exercise, Figure, Flow, L, Later, Points, Recap, Rows, Scenario, Side, Step, Stepper, Svg, T, Table, type Lesson } from "../kit";

/* ------------------------------------------------------------------ */
/* OOP 7 · Lesson 1 · Lists, Sets and Maps                            */
/* ------------------------------------------------------------------ */

const COLL_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<Integer> orders = new ArrayList<>();      // interface on the left
        orders.add(45); orders.add(5); orders.add(15); orders.add(56);
        System.out.println(orders);                   // keeps insertion order

        orders = new LinkedList<>(orders);            // swap the implementation, same API
        orders.add(1);
        System.out.println(orders.getClass().getSimpleName() + " " + orders);

        List<Integer> shared = new Vector<>(orders);  // also a List
        System.out.println(shared.contains(15) + " " + shared.size());

        orders.remove(1);                             // removes the element at INDEX 1
        System.out.println(orders);
        orders.remove(Integer.valueOf(1));            // removes the VALUE 1
        System.out.println(orders);
    }
}`;

const COLL_OUT = `[45, 5, 15, 56]
LinkedList [45, 5, 15, 56, 1]
true 5
[45, 15, 56, 1]
[45, 15, 56]`;

/** A list drawn as numbered cells. `gone` = index being removed (red). */
function Cells({ kind, items, gone, verdict }: { kind: string; items: number[]; gone?: number; verdict: string }) {
  const x0 = 150;
  return (
    <Svg w={560} h={120} label={`${kind} holding ${items.join(", ")}`}>
      <Box x={10} y={24} w={124} h={44} tone="accent" sub={[kind]} />
      {items.map((v, i) => (
        <g key={i}>
          <Box x={x0 + i * 64} y={24} w={56} h={44} tone={i === gone ? "red" : "blue"} sub={[String(v)]} />
          <T x={x0 + i * 64 + 28} y={86} kind="lab">
            [{i}]
          </T>
        </g>
      ))}
      <T x={280} y={112} kind={gone !== undefined ? "r" : "g"}>
        {verdict}
      </T>
    </Svg>
  );
}

const PQ_CODE = `import java.util.*;

class Order {
    String item;
    int priority;                                    // 1 = most urgent
    Order(String item, int priority) { this.item = item; this.priority = priority; }
}

public class Main {
    public static void main(String[] args) {
        // Min-heap: the smallest priority number always comes out first
        PriorityQueue<Order> urgent = new PriorityQueue<>((a, b) -> Integer.compare(a.priority, b.priority));
        urgent.add(new Order("cake", 3));
        urgent.add(new Order("bun", 1));
        urgent.add(new Order("bread", 2));
        while (!urgent.isEmpty()) {
            System.out.println(urgent.poll().item);  // poll = take out the top
        }

        // ArrayDeque as a stack: last in, first out
        Deque<Integer> stack = new ArrayDeque<>();
        stack.push(45);
        stack.push(5);
        stack.push(15);
        System.out.println(stack.pop() + " " + stack.peek());

        // ArrayDeque as a queue: first in, first out
        Deque<Integer> queue = new ArrayDeque<>();
        queue.offer(45);
        queue.offer(5);
        queue.offer(15);
        System.out.println(queue.poll() + " " + queue.peek());
    }
}`;

const PQ_OUT = `bun
bread
cake
15 5
45 5`;

const LINKED_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<Integer> board = new ArrayList<>(List.of(45, 5, 15, 56));
        LinkedList<Integer> queue = new LinkedList<>(List.of(45, 5, 15, 56));

        board.add(0, 1);          // ArrayList: every element shifts one place right
        queue.addFirst(1);        // LinkedList: only two links change
        System.out.println(board + " " + queue);

        System.out.println(board.get(3) + " " + queue.get(3));   // same answer, very different work
        queue.removeFirst();
        System.out.println(queue);
    }
}`;

const LINKED_OUT = `[1, 45, 5, 15, 56] [1, 45, 5, 15, 56]
15 15
[45, 5, 15, 56]`;

const SETS_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<String> orders = List.of("bun", "cake", "apple", "bun", "donut", "cake");

        Set<String> hash   = new HashSet<>(orders);        // fastest, no order promised
        Set<String> linked = new LinkedHashSet<>(orders);  // keeps first-seen order
        Set<String> tree   = new TreeSet<>(orders);        // always sorted

        System.out.println("HashSet       " + hash);
        System.out.println("LinkedHashSet " + linked);
        System.out.println("TreeSet       " + tree);
        System.out.println(hash.add("bun") + " " + hash.size());   // already there
    }
}`;

const SETS_OUT = `HashSet       [apple, cake, donut, bun]
LinkedHashSet [bun, cake, apple, donut]
TreeSet       [apple, bun, cake, donut]
false 4`;

const MAPS_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        String[] sold = {"bun", "cake", "bun", "donut", "bun", "cake"};

        Map<String, Integer> count = new HashMap<>();
        for (String item : sold) {
            count.put(item, count.getOrDefault(item, 0) + 1);   // 0 the first time
        }
        System.out.println(count);
        System.out.println(count.get("bun") + " " + count.get("tea"));   // missing key gives null

        Map<String, Integer> sorted = new TreeMap<>(count);   // keys in sorted order
        System.out.println(sorted);
        for (Map.Entry<String, Integer> e : sorted.entrySet()) {
            System.out.println(e.getKey() + " x" + e.getValue());
        }
    }
}`;

const MAPS_OUT = `{cake=2, donut=1, bun=3}
3 null
{bun=3, cake=2, donut=1}
bun x3
cake x2
donut x1`;

const UTIL_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Collection<Integer> orders = new ArrayList<>(List.of(45, 5, 15, 56));   // Collection: an interface
        List<Integer> list = new ArrayList<>(orders);

        Collections.sort(list);                                // Collections: a helper class
        System.out.println(list);
        System.out.println(Collections.max(list) + " " + Collections.min(list));
        Collections.reverse(list);
        System.out.println(list);
        List<Integer> readOnly = Collections.unmodifiableList(list);
        System.out.println(readOnly.size() + " " + orders.contains(15));
    }
}`;

const UTIL_OUT = `[5, 15, 45, 56]
56 5
[56, 45, 15, 5]
4 true`;

const FAILFAST_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<Integer> orders = new ArrayList<>(List.of(45, 5, 15, 56));
        for (Integer o : orders) {
            if (o < 10) orders.remove(o);       // change the list mid-loop
        }
        System.out.println(orders);
    }
}`;

const FAILFAST_OUT = `Exception in thread "main" java.util.ConcurrentModificationException
	at java.base/java.util.ArrayList$Itr.checkForComodification(ArrayList.java:1104)
	at java.base/java.util.ArrayList$Itr.next(ArrayList.java:1058)
	at Main.main(Main.java:6)`;

const FAILFIX_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<Integer> orders = new ArrayList<>(List.of(45, 5, 15, 56, 3));

        Iterator<Integer> it = orders.iterator();
        while (it.hasNext()) {
            if (it.next() < 10) it.remove();    // fix 1: remove through the iterator
        }
        System.out.println(orders);

        List<Integer> more = new ArrayList<>(List.of(45, 5, 15, 56, 3));
        more.removeIf(o -> o < 10);             // fix 2: one line, same idea inside
        System.out.println(more);
    }
}`;

const FAILFIX_OUT = `[45, 15, 56]
[45, 15, 56]`;

const FIXED_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<String> menu = List.of("bun", "cake");          // fully unmodifiable
        try {
            menu.add("tea");
        } catch (UnsupportedOperationException e) {
            System.out.println("List.of: add refused");
        }

        String[] arr = {"bun", "cake"};
        List<String> view = Arrays.asList(arr);              // a fixed-size view of arr
        view.set(0, "tea");                                  // set is allowed
        System.out.println(view + " " + Arrays.toString(arr));   // the array changed too
        try {
            view.add("donut");
        } catch (UnsupportedOperationException e) {
            System.out.println("Arrays.asList: add refused");
        }

        List<String> mine = new ArrayList<>(List.of("bun", "cake"));   // a real, growable copy
        mine.add("tea");
        System.out.println(mine);
    }
}`;

const FIXED_OUT = `List.of: add refused
[tea, cake] [tea, cake]
Arrays.asList: add refused
[bun, cake, tea]`;

const DEDUP_CODE = `import java.util.*;

public class Main {
    static List<String> dedup(List<String> items) {
        return new ArrayList<>(new LinkedHashSet<>(items));
    }
    public static void main(String[] args) {
        System.out.println(dedup(List.of("bun", "cake", "bun", "tea", "cake")));
    }
}`;

const SAFE_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<Integer> orders = new ArrayList<>(List.of(45, 5, 15, 56, 3));
        Iterator<Integer> it = orders.iterator();
        while (it.hasNext()) {
            if (it.next() < 10) it.remove();
        }
        System.out.println(orders);
    }
}`;

const WORDS_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        String text = "bun cake bun tea cake bun";
        Map<String, Integer> freq = new TreeMap<>();
        for (String w : text.split(" ")) {
            freq.merge(w, 1, Integer::sum);
        }
        System.out.println(freq);
    }
}`;

function CollectionsBody() {
  return (
    <>
      <Scenario
        title="A bakery's order board"
        cast={[
          ["List", "the contract the board's software is written against: add, remove, size, contains"],
          ["ArrayList", "the first board: a resizable array of order numbers"],
          ["LinkedList", "a replacement board; the software doesn't notice the swap"],
          ["Vector", "an old, synchronised board kept for a shared screen"],
          ["Set", "the menu: each item once, no duplicates"],
          ["Map", "the sales count: item name → how many sold"],
        ]}
      >
        <p>
          The bakery writes order numbers on a board: 45, 5, 15, 56. Later they swap the board for a different kind, and a
          second screen keeps its own copy. Because all the code talks to the board through the <code>List</code> interface,
          none of it has to change. Then a clerk tries to cross out order number 1, and crosses out the wrong one.
        </p>
        <p>
          The bakery also keeps a menu (no item twice) and a count of how many of each item it sold today. Those are a{" "}
          <code>Set</code> and a <code>Map</code>.
        </p>
      </Scenario>

      <p>
        A <strong>collection</strong> is an object that holds other objects: a list of orders, a set of menu items. Java ships
        ready-made ones in <code>java.util</code>, called the <strong>Collections Framework</strong>. You never write your own
        resizable array again.
      </p>
      <p>
        They all share common methods such as <code>add</code>, <code>remove</code>, <code>size</code>,{" "}
        <code>isEmpty</code> and <code>contains</code>, because they implement the same interfaces. It's OOP applied at scale:
        a few interfaces, many classes implementing them, and code written against the interface.
      </p>

      <Figure
        caption={
          <>
            Interfaces extend interfaces (<code>List</code> extends <code>Collection</code>); classes implement them.{" "}
            <code>Map</code> doesn't extend <code>Collection</code>, a standard interview gotcha. It still belongs to the
            framework, and you can view a map's keys, values and entries as collections.
          </>
        }
      >
        <Svg w={680} h={292} label="Collection interface hierarchy, with Map separate">
          <Box x={165} y={10} w={140} h={36} title="Iterable" />
          <Box x={165} y={74} w={140} h={36} tone="accent" title="Collection" />
          <Arrow from={[235, 74]} to={[235, 48]} head="tri" />
          <Box x={20} y={140} w={120} h={36} tone="accent" title="List" line={5} />
          <Box x={175} y={140} w={120} h={36} tone="accent" title="Set" />
          <Box x={330} y={140} w={120} h={36} tone="accent" title="Queue" />
          <Arrow from={[80, 140]} to={[205, 112]} head="tri" />
          <Arrow from={[235, 140]} to={[235, 112]} head="tri" />
          <Arrow from={[390, 140]} to={[265, 112]} head="tri" />
          <Box x={20} y={192} w={120} h={26} tone="blue" sub={["ArrayList"]} line={5} />
          <Box x={20} y={224} w={120} h={26} tone="blue" sub={["LinkedList"]} line={9} />
          <Box x={20} y={256} w={120} h={26} tone="blue" sub={["Vector → Stack"]} line={13} />
          <Box x={175} y={192} w={120} h={26} sub={["HashSet"]} />
          <Box x={175} y={224} w={120} h={26} sub={["LinkedHashSet"]} />
          <Box x={175} y={256} w={120} h={26} sub={["TreeSet"]} />
          <Box x={330} y={192} w={120} h={26} sub={["PriorityQueue"]} />
          <Box x={330} y={224} w={120} h={26} sub={["ArrayDeque"]} />
          <Box x={330} y={256} w={120} h={26} sub={["LinkedList"]} />
          <rect className="sv-zone" x={480} y={60} width={190} height={222} rx={10} />
          <Box x={525} y={78} w={100} h={36} tone="amber" title="Map" />
          <Box x={510} y={128} w={130} h={26} sub={["HashMap"]} />
          <Box x={510} y={160} w={130} h={26} sub={["LinkedHashMap"]} />
          <Box x={510} y={192} w={130} h={26} sub={["TreeMap"]} />
          <T x={575} y={242} kind="r">
            NOT a Collection
          </T>
          <T x={575} y={264}>
            key → value pairs
          </T>
        </Svg>
      </Figure>

      <h2>Lists: one interface, many boards</h2>
      <Code code={COLL_CODE} hl="5,16,18" output={COLL_OUT} />

      <p>
        <L line={5} /> declares the variable as <code>List</code>, the interface, so <L line={9} /> can swap in a{" "}
        <code>LinkedList</code> and every later call still compiles. <L line={13} /> shows that the old{" "}
        <code>Vector</code> is a <code>List</code> too. <L line={16} /> and <L line={18} /> look alike but call different
        methods.
      </p>

      <Stepper code="coll-steps" after={<Code id="coll-steps" code={COLL_CODE} output={COLL_OUT} />}>
        <Step line="5-7" caption={<>An <code>ArrayList</code> behind a <code>List</code> variable. A list keeps insertion order.</>}>
          <Cells kind="ArrayList" items={[45, 5, 15, 56]} verdict="prints [45, 5, 15, 56]" />
        </Step>
        <Step line="9-11" caption={<>Swap the implementation: <code>new LinkedList&lt;&gt;(orders)</code> copies the elements. Same API, so <code>add(1)</code> works unchanged.</>}>
          <Cells kind="LinkedList" items={[45, 5, 15, 56, 1]} verdict="prints LinkedList [45, 5, 15, 56, 1]" />
        </Step>
        <Step line="13-14" caption={<><code>shared</code> is a separate <code>Vector</code> copy. It answers the same <code>List</code> questions: contains 15, size 5.</>}>
          <Cells kind="Vector" items={[45, 5, 15, 56, 1]} verdict="prints true 5" />
        </Step>
        <Step line="16-17" caption={<><code>orders.remove(1)</code>: the literal <code>1</code> is an <code>int</code>, and <code>remove(int index)</code> matches exactly, so it wins over boxing. Index 1 holds the value 5.</>}>
          <Cells kind="LinkedList" items={[45, 5, 15, 56, 1]} gone={1} verdict="removes INDEX 1 → [45, 15, 56, 1]" />
        </Step>
        <Step line="18-19" caption={<><code>Integer.valueOf(1)</code> is an object, so <code>remove(Object o)</code> is chosen and the value 1 goes.</>}>
          <Cells kind="LinkedList" items={[45, 15, 56, 1]} gone={3} verdict="removes VALUE 1 → [45, 15, 56]" />
        </Step>
      </Stepper>

      <Callout kind="trap" title="Trap · remove(int) vs remove(Object)">
        <p>
          On a {"List<Integer>"}, <code>list.remove(1)</code> picks the <code>remove(int index)</code> overload, because an exact
          match beats boxing. To remove the value 1, write <code>list.remove(Integer.valueOf(1))</code>. It's overload resolution
          from OOP 3 again.
        </p>
      </Callout>

      <h2>ArrayList vs LinkedList</h2>
      <p>
        Both are lists, so both keep order and allow duplicates. The difference is how they store the elements, and that
        decides which jobs are fast.
      </p>
      <p>
        An <code>ArrayList</code> keeps its elements in one array, side by side. A <code>LinkedList</code> keeps each element
        in its own small object, a <strong>node</strong>, and each node holds a link to the next one and the previous one.
      </p>
      <Figure caption={<>Putting order 1 at the front. The array has to shift every element one place right. The linked list makes one new node and changes two links.</>}>
        <Svg w={640} h={220} label="ArrayList cells shifting versus LinkedList nodes relinking">
          <T x={16} y={22} kind="lab" anchor="start">
            ARRAYLIST · ONE BLOCK OF CELLS
          </T>
          {[1, 45, 5, 15, 56].map((v, i) => (
            <Box key={i} x={16 + i * 60} y={32} w={56} h={40} tone={i === 0 ? "accent" : "blue"} sub={[String(v)]} />
          ))}
          <Arrow from={[90, 86]} to={[300, 86]} tone="red" head="red" label="add(0, 1): 4 elements shift right" labelAt={[196, 104]} />
          <T x={16} y={136} kind="lab" anchor="start">
            LINKEDLIST · NODES JOINED BY LINKS
          </T>
          {[1, 45, 5, 15, 56].map((v, i) => (
            <g key={i}>
              <Box x={16 + i * 124} y={148} w={70} h={40} tone={i === 0 ? "accent" : "blue"} sub={[String(v)]} />
              {i < 4 && <Arrow from={[86 + i * 124, 168]} to={[138 + i * 124, 168]} tone={i === 0 ? "green" : "plain"} head={i === 0 ? "green" : "plain"} />}
            </g>
          ))}
          <T x={320} y={212} kind="g">
            addFirst(1): one new node, two links change
          </T>
        </Svg>
      </Figure>
      <Code id="linked" code={LINKED_CODE} hl="8-9,12" output={LINKED_OUT} />
      <p>
        Both lists end up the same, but the work differs. On <L code="linked" line={12} />, <code>board.get(3)</code> jumps
        straight to cell 3. <code>queue.get(3)</code> has to walk node by node from the front: 1, 45, 5, 15.
      </p>
      <Table
        head={["Job", "ArrayList", "LinkedList"]}
        rows={[
          [<>Read by index, <code>get(i)</code></>, "Fast: jump straight to cell i", "Slow: walk from one end"],
          ["Add at the end", "Fast (now and then it copies into a bigger array)", "Fast"],
          ["Add or remove at the front", "Slow: everything shifts", "Fast: change two links"],
          ["Memory per element", "Small: just the cell", "Larger: a node with two extra links"],
        ]}
      />
      <Callout kind="tip" title="What to pick">
        <p>
          Use <code>ArrayList</code> by default; most code reads far more than it inserts at the front. If you need a queue or
          stack (add and remove at the ends), use <code>ArrayDeque</code>, which is usually faster than <code>LinkedList</code>{" "}
          for that job.
        </p>
      </Callout>

      <h2>Three kinds of Set</h2>
      <p>
        A <code>Set</code> holds each value at most once. Adding a value that's already there does nothing and returns{" "}
        <code>false</code>. The three common sets differ only in the order you get the items back.
      </p>
      <Code id="sets" code={SETS_CODE} hl="7-9" output={SETS_OUT} />
      <p>
        The same six orders went into all three sets, and each kept four items: the second "bun" and "cake" were dropped. On{" "}
        <L code="sets" line={14} />, adding "bun" again returns <code>false</code> and the size stays 4.
      </p>
      <Rows
        title="Which order each set gives back"
        head={["Set", "Order", "How it finds an item", "Speed"]}
        rows={[
          ["HashSet", "No promise (depends on hash codes)", "hashCode, then equals", "Fastest"],
          ["LinkedHashSet", "The order items were first added", "Same as HashSet, plus a linked list for order", "Nearly as fast"],
          ["TreeSet", "Sorted (alphabetical here)", "compareTo, walking a sorted tree", "A bit slower; items must be comparable"],
        ]}
      />
      <p>
        A <code>HashSet</code> is really a <code>HashMap</code> that only uses the keys. How that works is the whole{" "}
        <a href="#/oop-java/hashmap">next lesson</a>.
      </p>

      <h2>Maps: key → value</h2>
      <p>
        A <code>Map</code> stores pairs: a <strong>key</strong> you look up by, and the <strong>value</strong> stored with it.
        Keys are unique, like a Set; values can repeat. The bakery uses one to count sales.
      </p>
      <Code id="maps" code={MAPS_CODE} hl="9" output={MAPS_OUT} />
      <p>
        <L code="maps" line={9} /> reads the current count (0 if the item isn't there yet) and puts back one more. A key that
        was never added, like "tea" on <L code="maps" line={12} />, gives <code>null</code>. A <code>HashMap</code> prints in
        no promised order; copying it into a <code>TreeMap</code> sorts the keys. A <code>LinkedHashMap</code> would keep the
        order keys were added, just like the sets above.
      </p>

      <h2>Queues, stacks and heaps: the two classes DSA uses most</h2>
      <p>
        Two more collections matter a lot for DSA. A <code>PriorityQueue</code> always hands out the{" "}
        <em>smallest</em> item first. It is a <strong>min-heap</strong>. <code>ArrayDeque</code> is a double-ended queue: you can
        add and remove at both ends, so it works as a <strong>stack</strong> and as a <strong>queue</strong>.
      </p>
      <p>
        At the bakery, urgent orders should be baked first. Each order has a priority number, and 1 is the most urgent. A{" "}
        <a href="#/oop-java/comparing-lambdas">Comparator</a> tells the heap what "smallest" means: here, the smaller
        priority number.
      </p>
      <Code id="pq" code={PQ_CODE} hl="12,21,28" output={PQ_OUT} />
      <p>
        <L code="pq" line={12} /> passes a Comparator lambda, so the heap compares orders by <code>priority</code>. The order you
        add them in (<L code="pq" line="13-15" />) doesn't matter; <code>poll()</code> always removes the current top.{" "}
        <L code="pq" line={21} /> and <L code="pq" line={28} /> make the same class do two jobs: <code>push</code>/
        <code>pop</code> work at the front (a stack), while <code>offer</code>/<code>poll</code> add at the back and take from
        the front (a queue). <code>peek()</code> looks at the next item without removing it.
      </p>
      <Rows
        title="Who comes out next"
        head={["Structure", "Put in (in this order)", "Comes out first", "Rule"]}
        rows={[
          [<code>PriorityQueue</code>, "cake 3, bun 1, bread 2", "the smallest priority", "Smallest first (min-heap)"],
          [<>ArrayDeque as a stack</>, "45, 5, 15", "the last one pushed", "Last in, first out (LIFO)"],
          [<>ArrayDeque as a queue</>, "45, 5, 15", "the first one offered", "First in, first out (FIFO)"],
        ]}
      />
      <Callout kind="tip" title="Why DSA uses both">
        <p>
          <code>PriorityQueue</code> is the heap in "top K elements", "merge K sorted lists" and Dijkstra's shortest path. For a
          max-heap, reverse the Comparator: <code>(a, b) -&gt; Integer.compare(b.priority, a.priority)</code>.{" "}
          <code>ArrayDeque</code> is the stack for bracket matching and iterative DFS, and the queue for BFS. Prefer it over the
          old <code>Stack</code> class, which is synchronised and slower.
        </p>
      </Callout>
      <Deep title="Printing a PriorityQueue looks unsorted">
        <p>
          A heap only promises that the <em>top</em> is the smallest. Inside, it stores items in an array arranged as a tree, not
          in sorted order. So <code>System.out.println(heap)</code> or a for-each loop can show them in a surprising order. Use{" "}
          <code>poll()</code> in a loop, as above, when you need them sorted.
        </p>
      </Deep>

      <h2>Collection vs Collections</h2>
      <p>
        One letter apart, completely different things. <code>Collection</code> is an <strong>interface</strong>: the parent of{" "}
        <code>List</code>, <code>Set</code> and <code>Queue</code>. <code>Collections</code> is a <strong>helper class</strong>{" "}
        full of static methods that work on collections, like <code>Arrays</code> does for arrays.
      </p>
      <Code id="collsutil" code={UTIL_CODE} hl="5,8" output={UTIL_OUT} />
      <Table
        head={["", "Collection", "Collections"]}
        rows={[
          ["What it is", "An interface", "A class with only static methods"],
          ["You use it as", <>A variable type: <code>{"Collection<Integer> orders"}</code></>, <><code>Collections.sort(list)</code>, <code>max</code>, <code>reverse</code>, <code>unmodifiableList</code></>],
          ["Package", <code>java.util</code>, <code>java.util</code>],
        ]}
      />

      <h2>Changing a list while you loop over it</h2>
      <p>
        A for-each loop over a list secretly uses an <strong>iterator</strong>: a small object that remembers where you are
        in the list and hands you the next element. Change the list behind its back and the iterator gets confused.
      </p>
      <Code id="failfast" code={FAILFAST_CODE} hl="7" outputKind="runtime" output={FAILFAST_OUT} />
      <p>
        The list keeps a change counter. The iterator copies that number when the loop starts, and checks it on every{" "}
        <code>next()</code>. <L code="failfast" line={7} /> removes 5 directly from the list, so the counter moves, and the next
        check fails. Failing at once like this is called <strong>fail-fast</strong>: better a loud error now than a wrong answer
        later.
      </p>
      <Rows
        title="The loop, one turn at a time"
        head={["Turn", "next() gives", "List after the turn", "Counter: list / iterator"]}
        rows={[
          ["1", "45", "[45, 5, 15, 56]", "0 / 0 · fine"],
          ["2", "5 (then remove(5))", "[45, 15, 56]", "1 / 0 · changed"],
          ["3", "checks the counter first", "unchanged", "1 ≠ 0 → ConcurrentModificationException"],
        ]}
        hl={[3]}
      />
      <p>Two safe ways to do the same job:</p>
      <Code id="failfix" code={FAILFIX_CODE} hl="9,14" output={FAILFIX_OUT} />
      <p>
        <L code="failfix" line={9} /> removes through the iterator itself, so it updates its own copy of the counter.{" "}
        <L code="failfix" line={14} /> does the same in one line. Despite the name, this exception has nothing to do with
        threads here: one thread is enough.
      </p>
      <Deep title="Two odd cases worth knowing">
        <p>
          Removing the <em>second-to-last</em> element does not throw. After the removal the loop thinks it has reached the
          end, so it stops before the counter check. The loop just skips the last element silently, which is worse. Never rely
          on it.
        </p>
        <p>
          Lists built for sharing between threads, like <code>CopyOnWriteArrayList</code>, never throw this exception. Their
          iterator walks a snapshot taken when the loop started.
        </p>
      </Deep>

      <h2>Lists you can't change</h2>
      <p>
        <code>List.of(...)</code> and <code>Arrays.asList(...)</code> both give you a list in one line, but neither is a normal{" "}
        <code>ArrayList</code>. Calling <code>add</code> on them throws <code>UnsupportedOperationException</code>.
      </p>
      <Code id="fixed" code={FIXED_CODE} hl="5,13,22" output={FIXED_OUT} />
      <p>
        <L code="fixed" line={13} />: <code>Arrays.asList</code> wraps the array you gave it. Its size is fixed, but{" "}
        <code>set</code> works, and it writes straight into the array, so <code>arr</code> changed too.{" "}
        <L code="fixed" line={22} /> is the usual fix: copy into a new <code>ArrayList</code> when you need to grow.
      </p>
      <Table
        head={["", <code>List.of(...)</code>, <code>Arrays.asList(arr)</code>, <code>new ArrayList&lt;&gt;(...)</code>]}
        rows={[
          [<><code>add</code> / <code>remove</code></>, "✗ throws", "✗ throws", "✓"],
          [<code>set</code>, "✗ throws", "✓ and the array changes too", "✓"],
          [<code>null</code>, "✗ NullPointerException", "✓", "✓"],
        ]}
      />

      <h2>Which collection should I use?</h2>
      <Table
        head={["You need…", "Use", "Why"]}
        rows={[
          ["An ordered list you mostly read by index", <code>ArrayList</code>, "Fast get(i), compact"],
          ["A queue or stack (add/remove at the ends)", <code>ArrayDeque</code>, "Fast at both ends, no index walking"],
          ["Always take out the smallest (or highest priority) first", <code>PriorityQueue</code>, "Keeps the smallest on top"],
          ["Unique items, order doesn't matter", <code>HashSet</code>, "Fastest contains/add"],
          ["Unique items in the order they arrived", <code>LinkedHashSet</code>, "Remembers insertion order"],
          ["Unique items, always sorted", <code>TreeSet</code>, "Sorted, plus first/last/range queries"],
          ["Look up a value by a key", <code>HashMap</code>, "Fastest get/put"],
          ["Key lookup, keys in arrival order", <code>LinkedHashMap</code>, "Predictable printing and looping"],
          ["Key lookup, keys sorted", <code>TreeMap</code>, "Sorted keys, range queries"],
          ["A fixed list that must never change", <code>List.of(...)</code>, "Refuses every change"],
        ]}
      />

      <Deep title="ArrayList vs Vector (an old interview question)">
        <Table
          head={["", "ArrayList", "Vector"]}
          rows={[
            ["Synchronised", "✗", "✓ every method"],
            ["Thread safety", "Not safe if threads share it", "Only one thread inside a method at a time"],
            ["Speed", "Faster", "Slower: it locks on every call"],
            ["Growth", "About 1.5× when full", "2× when full"],
            ["Status", "The default choice", "Legacy (Java 1.0)"],
          ]}
        />
        <p>
          "Synchronised" means a <Later href="#/os/threads-locks" lesson="Threads, races and locks">lock (think: one key for a room)</Later>{" "}
          guards each method, so only one thread can be inside it at a time. That still isn't enough. A check-then-act
          sequence like <code>if (!v.contains(x)) v.add(x)</code> can race, because another thread can slip in between the
          two calls. For shared lists today, use <code>CopyOnWriteArrayList</code>, or{" "}
          <code>Collections.synchronizedList</code> with your own lock around compound actions. Don't pick Vector for new code.
        </p>
      </Deep>

      <h2>Practice</h2>
      <Exercise
        title="Write it"
        hint={<>Which set keeps the order items were first added?</>}
        solution={<Code id="ex-dedup" code={DEDUP_CODE} output={`[bun, cake, tea]`} />}
      >
        <p>
          Write <code>{"static List<String> dedup(List<String> items)"}</code> that removes duplicates but keeps the order each
          item first appeared. <code>dedup(List.of("bun", "cake", "bun", "tea", "cake"))</code> should give{" "}
          <code>[bun, cake, tea]</code>.
        </p>
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>Use an explicit <code>Iterator</code> and its own <code>remove()</code>.</>}
        solution={<Code id="ex-safe" code={SAFE_CODE} output={`[45, 15, 56]`} />}
      >
        <p>
          Start from <code>[45, 5, 15, 56, 3]</code> and remove every order below 10 with a <code>while</code> loop, without{" "}
          <code>removeIf</code> and without a <code>ConcurrentModificationException</code>.
        </p>
      </Exercise>
      <Exercise
        title="Write it"
        hint={<><code>map.merge(word, 1, Integer::sum)</code> adds 1, or puts 1 if the word is new.</>}
        solution={<Code id="ex-words" code={WORDS_CODE} output={`{bun=3, cake=2, tea=1}`} />}
      >
        <p>
          Count each word in <code>"bun cake bun tea cake bun"</code> and print the counts with the words in alphabetical
          order.
        </p>
      </Exercise>

      <Recap
        items={[
          <>Declare with the interface (<code>{"List<Integer> orders"}</code>) so you can swap the implementation freely.</>,
          <>ArrayList for reading by index; ArrayDeque for queues and stacks; LinkedList rarely wins.</>,
          <>HashSet: no order. LinkedHashSet: arrival order. TreeSet: sorted. Same for the three Maps.</>,
          <><code>Map</code> is part of the framework but does not extend <code>Collection</code>. <code>Collections</code> is a helper class.</>,
          <>Never remove from a list inside a for-each loop. Use <code>Iterator.remove</code> or <code>removeIf</code>.</>,
          <><code>List.of</code> refuses all changes; <code>Arrays.asList</code> refuses add/remove but writes <code>set</code> through to the array.</>,
        ]}
      />
    </>
  );
}


const HM_CODE = `import java.util.*;

public class Main {
    // The same steps HashMap does inside: mix the bits, then keep the last few.
    static int bucket(String key, int buckets) {
        int h = key.hashCode();
        h = h ^ (h >>> 16);
        return h & (buckets - 1);
    }

    public static void main(String[] args) {
        Map<String, Integer> points = new HashMap<>();   // 16 buckets to start
        points.put("Asha", 120);
        points.put("Kabir", 80);
        points.put("Ravi", 45);                          // lands in Asha's bucket
        points.put("Asha", 150);                         // same key: value replaced

        System.out.println(points.get("Ravi") + " " + points.size());
        System.out.println(points);
        for (String k : List.of("Asha", "Kabir", "Ravi")) {
            System.out.println(k + " " + k.hashCode() + " -> bucket " + bucket(k, 16) + " of 16, " + bucket(k, 32) + " of 32");
        }
    }
}`;

const HM_OUT = `45 3
{Asha=150, Ravi=45, Kabir=80}
Asha 2050251 -> bucket 4 of 16, 20 of 32
Kabir 72251349 -> bucket 11 of 16, 27 of 32
Ravi 2539842 -> bucket 4 of 16, 4 of 32`;

const HM3_CODE = `import java.util.*;
import java.util.concurrent.*;

public class Main {
    public static void main(String[] args) {
        Map<String, Integer> hm = new HashMap<>();
        hm.put(null, 0);                       // HashMap: one null key is fine
        System.out.println("HashMap " + hm);

        Map<String, Integer> ht = new Hashtable<>();
        try { ht.put(null, 0); } catch (NullPointerException e) { System.out.println("Hashtable: null refused"); }

        Map<String, Integer> chm = new ConcurrentHashMap<>();
        try { chm.put(null, 0); } catch (NullPointerException e) { System.out.println("ConcurrentHashMap: null refused"); }
    }
}`;

const HM3_OUT = `HashMap {null=0}
Hashtable: null refused
ConcurrentHashMap: null refused`;

const PHONE_CODE = `import java.util.*;

final class Phone {
    private final String number;
    Phone(String number) { this.number = number; }

    @Override public boolean equals(Object o) {
        return o instanceof Phone p && p.number.equals(number);
    }
    @Override public int hashCode() { return number.hashCode(); }
}

public class Main {
    public static void main(String[] args) {
        Map<Phone, String> owner = new HashMap<>();
        owner.put(new Phone("98100"), "Asha");
        System.out.println(owner.get(new Phone("98100")));   // a different but equal object
        System.out.println(owner.size());
    }
}`;

const AABB_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        System.out.println("Aa".hashCode() + " " + "BB".hashCode());
        Map<String, Integer> m = new HashMap<>();
        m.put("Aa", 1);
        m.put("BB", 2);
        System.out.println(m.size() + " " + m.get("Aa") + " " + m.get("BB"));
    }
}`;


/* ------------------------------------------------------------------ */
/* OOP 7 · Lesson 2 · How HashMap works                                */
/* ------------------------------------------------------------------ */

/**
 * A HashMap's bucket table (idea copied from the Object Class lesson's HashSet picture).
 * `chains` = what sits in each bucket, in order; `look` = the bucket being searched.
 */
function HashTable({
  n = 16,
  chains,
  look,
  hot,
  top,
  verdict,
  ok = true,
}: {
  n?: 16 | 32;
  chains: Record<number, string[]>;
  look?: number;
  hot?: string;
  top: string;
  verdict?: string;
  ok?: boolean;
}) {
  const cw = n === 16 ? 38 : 19;
  const bx = (i: number) => 16 + i * cw;
  return (
    <Svg w={640} h={252} label={`HashMap points with ${n} buckets`}>
      <T x={320} y={22} kind="tm">
        {top}
      </T>
      <T x={16} y={48} kind="lab" anchor="start">
        {`HASHMAP points · ${n} BUCKETS`}
      </T>
      {Array.from({ length: n }, (_, i) => (
        <g key={i}>
          <rect className={look === i ? "sv-accent" : chains[i] ? "sv-blue" : "sv-plain"} x={bx(i)} y={58} width={cw - 4} height={30} rx={5} />
          {(n === 16 || chains[i] || look === i || i === 0 || i === n - 1) && (
            <T x={bx(i) + (cw - 4) / 2} y={104} kind="sm">
              {i}
            </T>
          )}
        </g>
      ))}
      {Object.entries(chains).map(([b, names]) => {
        const c = bx(Number(b)) + (cw - 4) / 2;
        const x = Math.max(4, Math.min(640 - 96, c - 46));
        return (
          <g key={b}>
            <Arrow from={[c, 88]} to={[x + 46, 116]} head="none" />
            {names.map((nm, k) => (
              <g key={nm}>
                <Box x={x} y={118 + k * 44} w={92} h={32} tone={nm === hot ? "accent" : "blue"} sub={[nm]} />
                {k > 0 && <Arrow from={[x + 46, 118 + k * 44 - 12]} to={[x + 46, 118 + k * 44]} />}
              </g>
            ))}
          </g>
        );
      })}
      {verdict && (
        <T x={320} y={240} kind={ok ? "g" : "r"}>
          {verdict}
        </T>
      )}
    </Svg>
  );
}

function HashMapBody() {
  return (
    <>
      <Scenario
        title="The bakery's loyalty card"
        cast={[
          ["points", "a HashMap from customer name to loyalty points"],
          ["Asha, Kabir, Ravi", "three customers; Asha and Ravi happen to land in the same bucket"],
          ["bucket", "one slot of the map's internal array, like one pigeonhole in a post office"],
        ]}
      >
        <p>
          Every customer has loyalty points. At the counter the cashier types a name and needs the points instantly, even with
          ten thousand customers. Checking every name one by one is far too slow.
        </p>
      </Scenario>

      <p>
        A <code>HashMap</code> avoids that search. It turns the key into a number, uses the number to pick one slot in an array,
        and looks only in that slot. This lesson walks through exactly how, with three real names and the real numbers Java
        computes for them.
      </p>

      <Callout kind="analogy" title="Think of a post office">
        <p>
          A post office has 16 pigeonholes. A clerk doesn't search every letter: they look at the last digit of the PIN code
          and go straight to that hole. Two letters can share a hole, so inside it they still check the full address.
        </p>
      </Callout>

      <h2>Four words first</h2>
      <Points>
        <li>
          <strong>hashCode</strong>: a number every object can compute about itself (from the{" "}
          <a href="#/oop-java/object-class">Object Class</a> lesson). Equal keys must give equal numbers. For a String it's
          computed from the characters.
        </li>
        <li>
          <strong>Bucket</strong>: one slot of the map's internal array. A new <code>HashMap</code> has 16.
        </li>
        <li>
          <strong>Collision</strong>: two different keys landing in the same bucket. The bucket then holds a small chain of
          entries.
        </li>
        <li>
          <strong>Load factor</strong>: how full the map may get before it grows, 0.75 by default. With 16 buckets, that's 16 ×
          0.75 = 12 entries.
        </li>
      </Points>

      <Code id="hm" code={HM_CODE} hl="13-16" output={HM_OUT} />
      <p>
        <L code="hm" line="5-9" /> repeats the two steps <code>HashMap</code> does inside, so the program can print the bucket
        numbers. The map holds three entries, not four: <L code="hm" line={16} /> reused Asha's key. The printed order follows
        the buckets, not the order of the <code>put</code> calls.
      </p>

      <h2>Step through put and get</h2>
      <Stepper code="hm-steps" after={<Code id="hm-steps" code={HM_CODE} output={HM_OUT} />}>
        <Step line={12} caption={<><code>new HashMap&lt;&gt;()</code>: 16 empty buckets. It will grow when it holds more than 12 entries (16 × 0.75).</>}>
          <HashTable chains={{}} top="16 empty buckets · grows after 12 entries" />
        </Step>
        <Step line="13,6-8" caption={<><code>put("Asha", 120)</code>. <code>"Asha".hashCode()</code> is 2050251. HashMap mixes the high bits into the low ones (2050260), then keeps the last 4 bits, because 16 = 2⁴. That gives bucket <strong>4</strong>. It's empty, so the entry goes in.</>}>
          <HashTable chains={{ 4: ["Asha=120"] }} look={4} hot="Asha=120" top={`"Asha" → 2050251 → mixed 2050260 → & 15 → bucket 4`} />
        </Step>
        <Step line={14} caption={<><code>put("Kabir", 80)</code>: hash 72251349 lands in bucket <strong>11</strong>. Empty, so in it goes.</>}>
          <HashTable chains={{ 4: ["Asha=120"], 11: ["Kabir=80"] }} look={11} hot="Kabir=80" top={`"Kabir" → 72251349 → bucket 11`} />
        </Step>
        <Step line={15} caption={<><code>put("Ravi", 45)</code>: hash 2539842 also lands in bucket <strong>4</strong>. A collision. HashMap calls <code>"Ravi".equals("Asha")</code>: false, so Ravi is a different key and joins the chain after Asha.</>}>
          <HashTable chains={{ 4: ["Asha=120", "Ravi=45"], 11: ["Kabir=80"] }} look={4} hot="Ravi=45" top={`"Ravi" → 2539842 → bucket 4 (taken!) → equals("Asha")? no`} verdict="collision: both live in bucket 4" ok={false} />
        </Step>
        <Step line={16} caption={<><code>put("Asha", 150)</code>: bucket 4 again. The first entry passes <code>equals</code>, so this is the <em>same</em> key. The value is replaced; no new entry. Size stays 3.</>}>
          <HashTable chains={{ 4: ["Asha=150", "Ravi=45"], 11: ["Kabir=80"] }} look={4} hot="Asha=150" top={`"Asha" → bucket 4 → equals("Asha")? yes → replace`} verdict="size() = 3" />
        </Step>
        <Step line={18} caption={<><code>get("Ravi")</code> does the same walk: hash → bucket 4 → Asha? no → Ravi? yes → 45. The other 15 buckets are never touched. That's why a lookup stays fast however big the map gets.</>}>
          <HashTable chains={{ 4: ["Asha=150", "Ravi=45"], 11: ["Kabir=80"] }} look={4} hot="Ravi=45" top={`get("Ravi") → bucket 4 → Asha? no → Ravi? yes`} verdict="prints 45 3" />
        </Step>
        <Step line={19} caption={<>Printing walks the buckets from 0 to 15: bucket 4 (Asha, then Ravi), then bucket 11 (Kabir). So a HashMap's order looks random and can change as it grows. Never rely on it.</>}>
          <HashTable chains={{ 4: ["Asha=150", "Ravi=45"], 11: ["Kabir=80"] }} top="{Asha=150, Ravi=45, Kabir=80}" />
        </Step>
        <Step line="20-21" caption={<>Resize. When the 13th entry goes in, the map doubles to 32 buckets and re-files every entry, now keeping the last 5 bits. Asha moves to 20, Kabir to 27, Ravi stays at 4. The collision is gone. Resizing costs time, so if you know you'll store 1000 entries, say so up front: <code>new HashMap&lt;&gt;(2000)</code>.</>}>
          <HashTable n={32} chains={{ 4: ["Ravi=45"], 20: ["Asha=150"], 27: ["Kabir=80"] }} top="after resize: & 31 instead of & 15" verdict="each entry stays put or moves exactly 16 places" />
        </Step>
      </Stepper>

      <p>
        One more rule for the worst case. If many keys pile into one bucket, walking the chain gets slow. Once a chain grows
        past 8 entries (and the map has at least 64 buckets), Java turns that chain into a small sorted tree, so a search
        takes a handful of steps instead of walking every entry. This is called <strong>treeifying</strong>.
      </p>

      <h2>What this means for your keys</h2>
      <Points>
        <li>
          Override <code>equals</code> and <code>hashCode</code> together, using the same fields. Without <code>hashCode</code>,
          two equal keys pick different buckets and <code>equals</code> never even runs (the Object Class lesson shows it).
        </li>
        <li>
          Use keys that never change: <code>String</code>, <code>Integer</code>, records, enums. If a key changes after it went
          in, its hash changes, the map looks in the wrong bucket, and the entry is lost (see "A mutable HashMap key" in the{" "}
          <a href="#/oop-java/traps">interview traps</a>).
        </li>
        <li>A good <code>hashCode</code> spreads keys out. One that returns the same number for everything puts every key in one bucket.</li>
      </Points>

      <h2>HashMap vs Hashtable vs ConcurrentHashMap</h2>
      <p>
        All three map keys to values with buckets. They differ in what happens when several{" "}
        <Later href="#/os/java-threads" lesson="Threads in Java">threads (several parts of a program running at the same time)</Later>{" "}
        use one map, and in whether <code>null</code> is allowed.
      </p>
      <Code id="hm3" code={HM3_CODE} hl="7,11,14" output={HM3_OUT} />
      <Table
        head={["", "HashMap", "Hashtable", "ConcurrentHashMap"]}
        rows={[
          ["Safe for many threads", "✗", "✓, one lock for the whole map", "✓, locks only the bucket being changed"],
          ["Speed with many threads", "(not safe)", "Slow: threads wait for each other", "Fast: threads mostly work in parallel"],
          [<><code>null</code> key or value</>, "One null key, null values OK", "✗ NullPointerException", "✗ NullPointerException"],
          ["Looping while another thread changes it", "Fail-fast exception", "Fail-fast iterators (its older elements()/keys() are not)", "Never throws; may or may not show new entries"],
          ["Status", "Default choice", "Legacy (Java 1.0); don't use", "The choice for shared maps"],
        ]}
      />
      <Callout kind="tip" title="Why ConcurrentHashMap refuses null">
        <p>
          With threads, <code>get(k)</code> returning <code>null</code> must mean one thing only: "no such key". If null values
          were allowed, you'd need a second call to tell the two apart, and another thread could change the map between your
          two calls.
        </p>
      </Callout>

      <Deep title="Inside the JDK: the details interviewers like">
        <Points>
          <li>The bucket array isn't created by <code>new HashMap&lt;&gt;()</code>; it's made on the first <code>put</code>.</li>
          <li>
            The bucket count is always a power of two, so "keep the last bits" is a single fast <code>&amp;</code> instead of a
            slow <code>%</code>.
          </li>
          <li>
            The mixing step <code>h ^ (h &gt;&gt;&gt; 16)</code> folds the high bits into the low ones. Without it, keys that
            differ only in their high bits would all share a bucket, since only the low bits pick it.
          </li>
          <li>
            On resize, each entry either stays at index <code>i</code> or moves to <code>i + oldSize</code>, depending on one
            extra bit. That's why Ravi stayed at 4 and Asha moved to 4 + 16 = 20.
          </li>
          <li>A treeified bucket turns back into a chain when it shrinks to 6 entries.</li>
          <li>
            <code>"Aa"</code> and <code>"BB"</code> have the same <code>hashCode</code> (2112): a famous real collision. Both are
            still stored, because <code>equals</code> tells them apart.
          </li>
        </Points>
      </Deep>

      <h2>Practice</h2>
      <Exercise
        title="Work it out on paper"
        hint={<>Bucket = mixed hash &amp; (buckets − 1). With 16 buckets that's the remainder after dividing by 16.</>}
        solution={
          <Rows
            head={["Mixed hash", "Bucket of 16 (& 15)", "Bucket of 32 (& 31)"]}
            rows={[
              ["53", "53 − 48 = 5", "53 − 32 = 21 (moved by 16)"],
              ["100", "100 − 96 = 4", "100 − 96 = 4 (stayed)"],
              ["77", "77 − 64 = 13", "77 − 64 = 13 (stayed)"],
            ]}
            note={<>And the map of capacity 16 grows on the 13th entry, because 16 × 0.75 = 12. A map made with <code>new HashMap&lt;&gt;(64)</code> grows after 64 × 0.75 = 48.</>}
          />
        }
      >
        <p>
          The mixed hashes of three keys are 53, 100 and 77. Which bucket does each land in with 16 buckets? And with 32? Then:
          after how many entries does a default map grow?
        </p>
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>Compare the number with <code>equals</code>, and return the number's own <code>hashCode</code>.</>}
        solution={<Code id="ex-phone" code={PHONE_CODE} output={`Asha\n1`} />}
      >
        <p>
          Write a <code>final class Phone</code> holding a <code>String number</code>, usable as a <code>HashMap</code> key.
          Put <code>new Phone("98100")</code> → <code>"Asha"</code> in a map, then <code>get</code> it with a{" "}
          <em>different</em> <code>new Phone("98100")</code> object. It must print <code>Asha</code>.
        </p>
      </Exercise>
      <Exercise
        title="Write it"
        solution={
          <>
            <Code id="ex-aabb" code={AABB_CODE} output={`2112 2112\n2 1 2`} />
            <p>Same hash, same bucket, but <code>equals</code> says they differ, so both entries are kept and each <code>get</code> finds its own.</p>
          </>
        }
      >
        <p>
          Print the <code>hashCode</code> of <code>"Aa"</code> and <code>"BB"</code>. Put both in a <code>HashMap</code> with
          values 1 and 2. Predict the size and both <code>get</code> results before you run it.
        </p>
      </Exercise>

      <Recap
        items={[
          <>put and get: hashCode → mix → keep the last bits → bucket → equals on what's in that bucket.</>,
          <>A collision is normal: the bucket holds a chain. Past 8 in one bucket (and 64+ buckets), the chain becomes a tree.</>,
          <>Load factor 0.75: 16 buckets grow to 32 on the 13th entry, and every entry is re-filed.</>,
          <>Keys need matching equals and hashCode, and must not change while they're in the map.</>,
          <>HashMap for one thread, ConcurrentHashMap for shared maps, Hashtable never. Only HashMap accepts null.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* OOP 7 · Lesson 3 · Enums                                            */
/* ------------------------------------------------------------------ */

const ENUM_CODE = `interface Greeter { void hello(); }

enum Week implements Greeter {                 // enums can implement interfaces
    Monday(true), Tuesday(true), Wednesday(true), Thursday(true),
    Friday(true), Saturday(false), Sunday(false);

    private final boolean working;             // enums can have fields

    Week(boolean working) {                    // implicitly private
        this.working = working;
        System.out.println("Constructor called for " + this);
    }

    boolean isWorking() { return working; }
    @Override public void hello() { System.out.println("hey how are you"); }
}

public class Main {
    public static void main(String[] args) {
        Week week = Week.Monday;               // first use: ALL constructors run, once
        week.hello();
        System.out.println(Week.valueOf("Monday") + " | Friday's ordinal = " + Week.Friday.ordinal());

        for (Week day : Week.values()) {
            if (!day.isWorking()) System.out.println(day + " is a holiday");
        }

        switch (week) {                        // enums work in switch
            case Saturday, Sunday -> System.out.println("weekend");
            default -> System.out.println("weekday");
        }
        System.out.println(week == Week.Monday);   // compare enums with ==
    }
}`;

const ENUM_OUT = `Constructor called for Monday
Constructor called for Tuesday
Constructor called for Wednesday
Constructor called for Thursday
Constructor called for Friday
Constructor called for Saturday
Constructor called for Sunday
hey how are you
Monday | Friday's ordinal = 4
Saturday is a holiday
Sunday is a holiday
weekday
true`;

const JAVAP_OUT = `final class Week extends java.lang.Enum<Week> implements Greeter {
  public static final Week Monday;
  public static final Week Tuesday;
  public static final Week Wednesday;
  public static final Week Thursday;
  public static final Week Friday;
  public static final Week Saturday;
  public static final Week Sunday;
  private final boolean working;
  private static final Week[] $VALUES;
  public static Week[] values();
  public static Week valueOf(java.lang.String);
  private Week(boolean);
  boolean isWorking();
  public void hello();
  private static Week[] $values();
  static {};
}`;

const DAYS: [string, boolean][] = [
  ["Monday", true],
  ["Tuesday", true],
  ["Wednesday", true],
  ["Thursday", true],
  ["Friday", true],
  ["Saturday", false],
  ["Sunday", false],
];

/** The Week class's seven static objects. `made` = how many exist so far. */
function WeekHeap({ made, hot = [], refTo, verdict }: { made: number; hot?: number[]; refTo?: number; verdict?: string }) {
  return (
    <Svg w={680} h={214} label={`Week class with ${made} of 7 constant objects created`}>
      <rect className="sv-zone" x={8} y={10} width={664} height={128} rx={10} />
      <T x={20} y={30} kind="lab" anchor="start">
        {made === 0 ? "WEEK CLASS · LOADING" : "WEEK CLASS · public static final FIELDS"}
      </T>
      {DAYS.map(([name, working], i) => {
        const x = 18 + i * 93;
        return i < made ? (
          <Box key={name} x={x} y={44} w={85} h={80} tone={hot.includes(i) ? "accent" : working ? "blue" : "green"} label={`#${i}`} sub={[name, working ? "working" : "holiday"]} />
        ) : (
          <Box key={name} x={x} y={44} w={85} h={80} dashed label={`#${i}`} sub={["not yet"]} mono={false} />
        );
      })}
      {refTo !== undefined && (
        <>
          <Box x={18} y={166} w={110} h={34} tone="accent" sub={["Week week"]} />
          <Arrow from={[73, 166]} to={[18 + refTo * 93 + 42, 126]} tone="accent" head="accent" />
        </>
      )}
      {verdict && (
        <T x={refTo !== undefined ? 400 : 340} y={188} kind="g">
          {verdict}
        </T>
      )}
    </Svg>
  );
}

function EnumsBody() {
  return (
    <>
      <Scenario
        title="An office calendar"
        cast={[
          ["Week", "the seven days, each knowing whether it's a working day"],
          ["Greeter", "anything that can say hello; every day can"],
          ["Main", "the calendar app: picks today, lists holidays, decides weekday or weekend"],
        ]}
      >
        <p>
          The office has exactly seven days, and Saturday and Sunday are holidays. Nobody should be able to invent an eighth
          day, or pass the string <code>"Funday"</code> where a day is expected. Each day also carries a fact about itself:
          is it a working day?
        </p>
      </Scenario>

      <p>
        An enum is a class with a fixed set of objects created for you, one per constant. Because it's a class, it can have
        fields, constructors, methods and interfaces. Why not <code>public static final String MONDAY = "Monday"</code>?
        Because then any string can sneak in where a day is expected. With an enum, the compiler accepts only the real
        constants: type safety.
      </p>

      <Code code={ENUM_CODE} hl="4-5,20" output={ENUM_OUT} />

      <p>
        <L line="4-5" /> list the seven constants; each <code>(true)</code> or <code>(false)</code> is an argument to the
        constructor on <L line={9} />. <L line={7} /> gives every day a field, <L line={3} /> makes every day a{" "}
        <code>Greeter</code>. Notice the output: all seven "Constructor called" lines come first, before{" "}
        <code>hey how are you</code>, even though <L line={20} /> only asks for Monday.
      </p>

      <h2>What an enum really is</h2>
      <p>
        Run <code>javap -p</code> on the compiled <code>Week.class</code> and the enum turns out to be an ordinary final class:
      </p>
      <Code id="javap" file="javap -p Week" code={JAVAP_OUT} hl="2-8,13" />
      <p>
        One <code>public static final Week</code> field per constant. A <code>private</code> constructor. A hidden{" "}
        <code>$VALUES</code> array behind <code>values()</code>. A <code>static {"{}"}</code> block that builds all seven objects
        when the class is first used. Here is that moment, step by step.
      </p>

      <Stepper code="enum-steps" after={<Code id="enum-steps" code={ENUM_CODE} output={ENUM_OUT} />}>
        <Step line={20} caption={<><code>Week.Monday</code> is the first time the program touches <code>Week</code>. The JVM loads the class and runs its static initialiser before handing anything back.</>}>
          <WeekHeap made={0} />
        </Step>
        <Step line="4,9-11" caption={<><code>Monday(true)</code> runs the constructor with <code>working = true</code>. It prints "Constructor called for Monday" and gets ordinal 0.</>}>
          <WeekHeap made={1} hot={[0]} />
        </Step>
        <Step line="4-5,9-11" caption={<>The other six follow in declaration order, each calling the constructor once. Saturday and Sunday get <code>false</code>. Seven objects, seven printed lines.</>}>
          <WeekHeap made={7} hot={[1, 2, 3, 4, 5, 6]} />
        </Step>
        <Step line="20-21" caption={<>Only now does <code>week</code> get its value: a reference to the Monday object. <code>hello()</code> prints "hey how are you".</>}>
          <WeekHeap made={7} hot={[0]} refTo={0} />
        </Step>
        <Step line="22,24-25" caption={<><code>valueOf("Monday")</code> and <code>values()</code> hand back the same seven objects. No constructor runs again. Friday sits at ordinal 4.</>}>
          <WeekHeap made={7} hot={[4, 5, 6]} refTo={0} verdict="no new objects" />
        </Step>
        <Step line={32} caption={<>There is exactly one Monday object, so <code>week == Week.Monday</code> compares two references to it: <code>true</code>.</>}>
          <WeekHeap made={7} hot={[0]} refTo={0} verdict="week == Week.Monday → true" />
        </Step>
      </Stepper>

      <h2>Rules to remember</h2>
      <Points>
        <li>
          Each constant is a <code>public static final</code> object of the enum's type, created exactly once, when the enum is
          first used.
        </li>
        <li>
          The constructor is <strong>always private</strong>. Writing no modifier doesn't make it package-private, and{" "}
          <code>public</code> or <code>protected</code> is a compile error. Nobody can create extra objects; that's why an enum
          makes a perfect Singleton.
        </li>
        <li>
          An enum can't <code>extends</code> anything, because it already extends <code>java.lang.Enum</code>. It can implement
          interfaces, and you can't subclass an enum.
        </li>
        <li>
          <code>values()</code> gives every constant in order, <code>ordinal()</code> gives the position starting at 0, and{" "}
          <code>valueOf("Monday")</code> turns a name into the constant.
        </li>
      </Points>

      <Compare>
        <Side kind="bad" title="A public constructor">
          <Code
            id="enum-pub"
            code={`enum Week {
    Monday(true), Saturday(false);
    private final boolean working;
    public Week(boolean working) { this.working = working; }
}`}
            hl="4"
            outputKind="compile"
            output={`Main.java:4: error: modifier public not allowed here`}
          />
        </Side>
        <Side kind="bad" title="An enum that extends a class">
          <Code
            id="enum-ext"
            code={`class Calendar { }
enum Week extends Calendar { Monday }`}
            hl="2"
            outputKind="compile"
            output={`Main.java:2: error: '{' expected`}
          />
        </Side>
      </Compare>

      <Callout kind="trap" title="Trap · valueOf with the wrong case">
        <p>
          <code>Week.valueOf("monday")</code> throws: the match is case-sensitive and exact.
        </p>
        <Code id="enum-vo" code={`Week day = Week.valueOf("monday");`} outputKind="runtime" output={`Exception in thread "main" java.lang.IllegalArgumentException: No enum constant Week.monday`} />
      </Callout>
      <Callout kind="trap" title="Trap · storing ordinal()">
        <p>
          Don't store <code>ordinal()</code> in a database: inserting a new constant shifts every number after it. Store{" "}
          <code>name()</code> instead.
        </p>
      </Callout>
      <Callout kind="modern" title="Common simplification">
        <p>
          A common mental model, <code>public static final Week Monday = new Week();</code>, is a good picture, but you can't
          actually write <code>new Week()</code>, even inside the enum. The compiler passes a hidden name and ordinal to{" "}
          <code>Enum</code>'s constructor (that's why <code>javap</code> shows only <code>Week(boolean)</code>: the extra two
          parameters are synthetic). For enum-keyed data, prefer <code>EnumMap</code> and <code>EnumSet</code>, which are faster
          than <code>HashMap</code> and <code>HashSet</code>.
        </p>
      </Callout>

      <h2>Practice</h2>
      <Exercise
        title="Write it"
        hint={<>Each constant passes its millilitres to a private constructor that stores them in a <code>final</code> field.</>}
        solution={<Code id="ex-size" code={EX_SIZE_CODE} output={EX_SIZE_OUT} />}
      >
        <p>
          Write <code>enum Size</code> for the bakery's coffee cups: SMALL 200 ml, MEDIUM 350 ml, LARGE 500 ml. Give it{" "}
          <code>ml()</code> and <code>price()</code> (Rs 1 per 10 ml), and print every size with a loop over{" "}
          <code>values()</code>.
        </p>
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>Declare <code>abstract int apply(int a, int b);</code> in the enum, and give each constant its own body in braces.</>}
        solution={<Code id="ex-op" code={EX_OP_CODE} output={EX_OP_OUT} />}
      >
        <p>
          Write <code>enum Op</code> with PLUS, MINUS and TIMES, where each constant has its own <code>apply(a, b)</code> and a
          symbol. Print <code>6 + 3 = 9</code> and the other two from a loop.
        </p>
      </Exercise>
      <Exercise
        title="Write it"
        hint={<><code>new EnumMap&lt;&gt;(Day.class)</code>, then <code>merge(d, 1, Integer::sum)</code>.</>}
        solution={
          <>
            <Code id="ex-enummap" code={EX_ENUMMAP_CODE} output={EX_ENUMMAP_OUT} />
            <p>An <code>EnumMap</code> always keeps the constants' declaration order, whatever order you added them in.</p>
          </>
        }
      >
        <p>
          Given orders on MON, SAT, SAT, SUN, MON, SAT, count orders per day in an <code>EnumMap</code>. In what order does it
          print, and why?
        </p>
      </Exercise>

      <Recap
        items={[
          <>An enum is a final class with one <code>public static final</code> object per constant.</>,
          <>All constants are built once, together, the first time the enum is used.</>,
          <>The constructor is always private; an enum can implement interfaces but never extend a class.</>,
          <>Compare with <code>==</code>; persist <code>name()</code>, not <code>ordinal()</code>; <code>valueOf</code> is case-sensitive.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Modern Java · Lesson 1 · Records & sealed classes                   */
/* ------------------------------------------------------------------ */

const REC_CODE = `import java.util.*;

record User(String name, int age, List<String> roles) {
    User {                                         // compact constructor: validate and normalise
        if (age < 0) throw new IllegalArgumentException("Age cannot be negative");
        roles = List.copyOf(roles);                // defensive copy: immutable for real
    }
    boolean isAdult() { return age >= 18; }        // records can have methods
}

public class Main {
    public static void main(String[] args) {
        List<String> roles = new ArrayList<>(List.of("admin"));
        User a = new User("Kunal", 25, roles);
        User b = new User("Kunal", 25, List.of("admin"));

        System.out.println(a);
        System.out.println(a.name() + " " + a.isAdult());
        System.out.println(a.equals(b) + " " + (a.hashCode() == b.hashCode()));

        roles.add("hacker");                       // changing the original list...
        System.out.println(a.roles());             // ...doesn't affect the record
        try {
            new User("X", -1, List.of());
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }
    }
}`;

const SHAPE_CODE = `sealed interface Shape permits Circle, Square, Rectangle {}
record Circle(double r) implements Shape {}                 // records are final
record Square(double side) implements Shape {}
final class Rectangle implements Shape {
    final double w, h;
    Rectangle(double w, double h) { this.w = w; this.h = h; }
}

public class Main {
    static double area(Shape s) {
        return switch (s) {                       // pattern switch
            case Circle c    -> Math.PI * c.r() * c.r();
            case Square sq   -> sq.side() * sq.side();
            case Rectangle r -> r.w * r.h;
            // no default needed: the compiler knows these are ALL the shapes
        };
    }
    public static void main(String[] args) {
        System.out.printf("%.2f %.2f %.2f%n", area(new Circle(1)), area(new Square(3)), area(new Rectangle(2, 5)));
    }
}`;

type ShapeName = "Circle" | "Square" | "Rectangle";
/** The sealed Shape family. `hit` = the case that matches; `tri` = what happens to an outsider. */
function ShapeTree({ hit, tri = "blocked", verdict, bad }: { hit?: ShapeName; tri?: "blocked" | "added"; verdict: string; bad?: boolean }) {
  const kids: [ShapeName, number, number, string, string, number][] = [
    ["Circle", 10, 150, "record Circle", "Math.PI·r·r", 2],
    ["Square", 175, 150, "record Square", "side·side", 3],
    ["Rectangle", 340, 170, "final Rectangle", "w·h", 4],
  ];
  return (
    <Svg w={640} h={196} label="Sealed Shape with three permitted subtypes">
      <Box x={230} y={12} w={180} h={40} tone="accent" title="sealed Shape" line={1} code="shape-steps" />
      {kids.map(([name, x, w, t, f, ln]) => (
        <g key={name}>
          <Box x={x} y={100} w={w} h={56} tone={hit === name ? "green" : "blue"} sub={[t, f]} line={ln} code="shape-steps" />
          <Arrow from={[x + w / 2, 100]} to={[300 + (x - 175) / 10, 54]} head="tri" />
        </g>
      ))}
      <Box x={525} y={100} w={105} h={56} tone={tri === "added" ? "amber" : "red"} dashed sub={["Triangle", tri === "added" ? "in permits" : "not permitted"]} />
      <Arrow from={[577, 100]} to={[360, 54]} tone="red" head={tri === "added" ? "tri" : "red"} dashed />
      <T x={320} y={184} kind={bad ? "r" : "g"}>
        {verdict}
      </T>
    </Svg>
  );
}

function RecordsSealedBody() {
  return (
    <>
      <h2>Records: data classes in one line</h2>
      <Scenario
        title="A sign-up service"
        cast={[
          ["User", "an account: name, age and the roles it was granted"],
          ["Main", "the sign-up code: creates users, compares them, rejects bad input"],
        ]}
      >
        <p>
          The service creates accounts and must never let a user's roles change behind its back. Two accounts with the same
          details should count as equal, and a negative age should be refused at the door.
        </p>
      </Scenario>
      <p>
        <code>record User(String name, int age) {"{}"}</code> gives you private final fields, a constructor, accessors{" "}
        <code>name()</code> and <code>age()</code> (not <code>getName()</code>), and correct <code>equals</code>,{" "}
        <code>hashCode</code> and <code>toString</code>. That's everything the{" "}
        <a href="#/oop-java/object-class">Object Class</a> lesson asked you to write by hand.
      </p>

      <Figure caption={<>One header line, and the compiler writes the rest. Hover a generated member to see where the code uses it.</>}>
        <Svg w={660} h={214} label="Members the compiler generates for record User">
          <Box x={130} y={10} w={400} h={40} tone="accent" sub={["record User(String name, int age, List<String> roles)"]} line={3} />
          <Box x={10} y={88} w={200} h={50} tone="blue" label="FIELDS" sub={["private final × 3"]} line={3} />
          <Box x={230} y={88} w={200} h={50} tone="blue" label="CONSTRUCTOR" sub={["+ your compact body"]} line="4-7,14-15" />
          <Box x={450} y={88} w={200} h={50} tone="blue" label="ACCESSORS" sub={["name() age() roles()"]} line="18,22" />
          <Box x={120} y={156} w={200} h={50} tone="green" label="toString" sub={["User[name=Kunal, ...]"]} line={17} />
          <Box x={340} y={156} w={200} h={50} tone="green" label="equals + hashCode" sub={["compare all components"]} line={19} />
          <Arrow from={[260, 50]} to={[110, 86]} />
          <Arrow from={[330, 50]} to={[330, 86]} />
          <Arrow from={[400, 50]} to={[550, 86]} />
        </Svg>
      </Figure>

      <Code
        id="rec"
        code={REC_CODE}
        hl="4-7"
        output={`User[name=Kunal, age=25, roles=[admin]]
Kunal true
true true
[admin]
Age cannot be negative`}
      />
      <p>
        The compact constructor on <L code="rec" line="4-7" /> has no parameter list: it runs before the fields are assigned,
        so it can validate (<L code="rec" line={5} />) and replace a parameter (<L code="rec" line={6} />). <L code="rec" line={19} />{" "}
        prints <code>true true</code> although <code>a</code> and <code>b</code> are different objects with different list
        instances: generated <code>equals</code> compares components. <L code="rec" line="21-22" /> mutates the caller's list,
        and the record still says <code>[admin]</code>, because it holds its own copy.
      </p>

      <Points>
        <li>
          A record is implicitly <code>final</code> and already extends <code>java.lang.Record</code>, so it can't extend
          anything. It can implement interfaces.
        </li>
        <li>No extra instance fields beyond the components. Static fields and methods are fine.</li>
        <li>
          Immutability is <strong>shallow</strong>: a <code>List</code> component can still be mutated unless you copy it in the
          compact constructor, as on <L code="rec" line={6} />. See "A record holding a list" in the <a href="#/oop-java/traps">interview traps</a>.
        </li>
        <li>Use records for DTOs, API responses, map keys and value objects; not for entities whose state changes.</li>
      </Points>

      <h2>Sealed classes: a closed family</h2>
      <Scenario
        title="A drawing app's area tool"
        cast={[
          ["Shape", "anything the app can draw; the family is closed"],
          ["Circle", "a circle of radius r"],
          ["Square", "a square of a given side"],
          ["Rectangle", "a w by h rectangle, written as a plain final class"],
          ["Main", "the area tool: one switch that must handle every shape"],
        ]}
      >
        <p>
          The app supports exactly three shapes. The area tool is one <code>switch</code>. When the team adds a fourth shape,
          they want the compiler to point at every switch that forgot it, instead of finding out from a user.
        </p>
      </Scenario>
      <p>
        <code>sealed</code> lists exactly which classes may extend a class or interface. Each permitted subclass must say how
        it continues: <code>final</code> (no further children), <code>sealed</code> (its own closed list) or{" "}
        <code>non-sealed</code> (open again). Records are implicitly <code>final</code>, so <code>Circle</code> and{" "}
        <code>Square</code> qualify as they are.
      </p>

      <Stepper code="shape-steps" after={<Code id="shape-steps" code={SHAPE_CODE} hl="1,11" output={`3.14 9.00 10.00`} />}>
        <Step line={1} caption={<><code>permits</code> closes the family: Circle, Square, Rectangle and nobody else. Each is final (<L code="shape-steps" line="2-4" />).</>}>
          <ShapeTree verdict="the compiler knows every Shape" />
        </Step>
        <Step line="11-12,19" caption={<><code>area(new Circle(1))</code>: the switch tests the patterns top to bottom. <code>case Circle c</code> matches and binds <code>c</code>.</>}>
          <ShapeTree hit="Circle" verdict="π · 1 · 1 = 3.14" />
        </Step>
        <Step line="13,19" caption={<><code>area(new Square(3))</code> matches <code>case Square sq</code>.</>}>
          <ShapeTree hit="Square" verdict="3 · 3 = 9.00" />
        </Step>
        <Step line="14,19" caption={<><code>area(new Rectangle(2, 5))</code> matches <code>case Rectangle r</code>. A plain class works in a pattern just like a record.</>}>
          <ShapeTree hit="Rectangle" verdict="2 · 5 = 10.00" />
        </Step>
        <Step line="15-16" caption={<>No <code>default</code>. The compiler checked that three cases cover all three permitted types, so the switch is <strong>exhaustive</strong>.</>}>
          <ShapeTree verdict="3 cases = 3 permitted types ✓" />
        </Step>
        <Step line={1} caption={<>Now add <code>Triangle</code> to <code>permits</code>. The same switch stops compiling until it gets a <code>case Triangle</code>. That's the point.</>}>
          <ShapeTree tri="added" bad verdict="error: the switch expression does not cover all possible input values" />
        </Step>
      </Stepper>

      <Compare>
        <Side kind="bad" title="Triangle added, switch not updated">
          <Code
            id="shape-tri"
            code={`sealed interface Shape permits Circle, Square, Rectangle, Triangle {}
record Circle(double r) implements Shape {}
record Square(double side) implements Shape {}
record Rectangle(double w, double h) implements Shape {}
record Triangle(double base, double height) implements Shape {}

public class Main {
    static double area(Shape s) {
        return switch (s) {
            case Circle c    -> Math.PI * c.r() * c.r();
            case Square sq   -> sq.side() * sq.side();
            case Rectangle r -> r.w() * r.h();
        };
    }
}`}
            hl="1,9"
            outputKind="compile"
            output={`Main.java:9: error: the switch expression does not cover all possible input values`}
          />
        </Side>
        <Side kind="bad" title="Triangle not in permits">
          <Code
            id="shape-np"
            code={`sealed interface Shape permits Circle, Square {}
record Circle(double r) implements Shape {}
record Square(double side) implements Shape {}
record Triangle(double base, double height) implements Shape {}   // not in permits`}
            hl="4"
            outputKind="compile"
            output={`Main.java:4: error: class is not allowed to extend sealed class: Shape (as it is not listed in its 'permits' clause)`}
          />
        </Side>
      </Compare>

      <Callout kind="tip" title="Why sealed matters">
        <p>
          Polymorphism (OOP 3) lets you add new types without touching old code. Sealed hierarchies are the opposite trade-off:
          the set of types is fixed, so the compiler can check that a <code>switch</code> covers every case. Add a{" "}
          <code>Triangle</code> to <code>permits</code> and every non-exhaustive switch stops compiling, which is exactly what
          you want.
        </p>
      </Callout>

      <Deep title="Serialization: saving an object as bytes (optional, asked in interviews)">
        <p>
          <strong>Serialization</strong> turns an object into a stream of bytes, so it can be saved to a file or sent over a
          network. <strong>Deserialization</strong> turns those bytes back into a new object. A class allows it by implementing{" "}
          <code>java.io.Serializable</code>, an interface with no methods: just a "this is allowed" label.
        </p>
        <Code id="ser" code={`import java.io.*;

class Student implements Serializable {             // "may be turned into bytes"
    private static final long serialVersionUID = 1L; // version number of this class's shape
    String name;
    int marks;
    transient String password;                       // transient: never written out

    Student(String name, int marks, String password) {
        this.name = name; this.marks = marks; this.password = password;
    }
}

public class Main {
    public static void main(String[] args) throws Exception {
        Student kunal = new Student("Kunal", 88, "secret123");

        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ObjectOutputStream out = new ObjectOutputStream(bytes)) {
            out.writeObject(kunal);                  // object -> bytes
        }

        try (ObjectInputStream in = new ObjectInputStream(new ByteArrayInputStream(bytes.toByteArray()))) {
            Student copy = (Student) in.readObject(); // bytes -> a new object
            System.out.println(copy.name + " " + copy.marks + " " + copy.password);
            System.out.println(copy == kunal);
        }
    }
}`} hl="3-4,7" output={`Kunal 88 null\nfalse`} note={<>The <code>password</code> came back as <code>null</code> because <code>transient</code> fields are skipped, and the copy is a brand-new object, so <code>==</code> is <code>false</code>.</>} />
        <Points>
          <li>
            <code>transient</code> (<L code="ser" line={7} />) means "don't save this field". After reading back it holds its
            default (<code>null</code>, 0, false). Use it for passwords and for values you can recompute.
          </li>
          <li>
            <code>serialVersionUID</code> (<L code="ser" line={4} />) is a version number for the class. If the bytes were
            written with a different number, reading them throws <code>InvalidClassException</code>. Declare it yourself;
            otherwise Java computes one from the class's shape and a tiny edit changes it.
          </li>
          <li>
            Without <code>implements Serializable</code>, <code>writeObject</code> throws{" "}
            <code>java.io.NotSerializableException: Student</code>.
          </li>
          <li>
            Records can be serialized too, and are read back through their canonical constructor, so its checks still run.
            Never deserialize bytes from a source you don't trust: crafted bytes can attack the program.
          </li>
        </Points>
      </Deep>

      <h2>Practice</h2>
      <Exercise
        title="Write it"
        hint={<>Check the rule inside a compact constructor, <code>{"Money { ... }"}</code>, with no parameter list.</>}
        solution={<Code id="ex-money" code={EX_MONEY_CODE} output={EX_MONEY_OUT} />}
      >
        <p>
          Write <code>record Money(int rupees)</code> that refuses a negative amount with an{" "}
          <code>IllegalArgumentException</code>, and has a <code>plus(Money other)</code> method that returns a new{" "}
          <code>Money</code>. Show that <code>new Money(120)</code> equals another <code>new Money(120)</code>.
        </p>
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>Three records that implement one sealed interface, and a switch with one case per record and no default.</>}
        solution={<Code id="ex-pay" code={EX_PAY_CODE} output={EX_PAY_OUT} />}
      >
        <p>
          Model the bakery's payments as a sealed interface <code>Payment</code> permitting <code>Upi</code>,{" "}
          <code>Card</code> and <code>Cash</code>. Write <code>fee(Payment p, int amount)</code> with a pattern switch: UPI and
          cash are free, cards cost 2%. What is the fee on Rs 500 for each?
        </p>
      </Exercise>

      <Recap
        items={[
          <>A record = private final fields, canonical constructor, accessors, <code>equals</code>/<code>hashCode</code>/<code>toString</code>, for free.</>,
          <>Validate and defensively copy in the compact constructor; record immutability is only shallow.</>,
          <><code>sealed ... permits</code> fixes the subtypes; each must be <code>final</code>, <code>sealed</code> or <code>non-sealed</code>.</>,
          <>A switch over a sealed type needs no <code>default</code>, and breaks loudly when a new subtype appears.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Modern Java · Lesson 2 · Immutability & design habits               */
/* ------------------------------------------------------------------ */

const EMP_CODE = `import java.util.*;

final class Employee {
    private final String name;
    private final int age;
    private final List<String> skills;

    Employee(String name, int age, List<String> skills) {
        this.name = name;
        this.age = age;
        this.skills = List.copyOf(skills);        // copy in (and it's unmodifiable)
    }
    String name() { return name; }
    List<String> skills() { return skills; }      // safe: List.copyOf can't be modified
    Employee withAge(int newAge) { return new Employee(name, newAge, skills); }
    @Override public String toString() { return name + "(" + age + ") " + skills; }
}

public class Main {
    public static void main(String[] args) {
        List<String> s = new ArrayList<>(List.of("Java"));
        Employee e = new Employee("Kunal", 25, s);
        s.add("Hacking");                          // doesn't leak in
        Employee older = e.withAge(26);
        System.out.println(e + " | " + older);
        try {
            e.skills().add("Go");
        } catch (UnsupportedOperationException ex) {
            System.out.println("skills can't be modified from outside");
        }
    }
}`;

const EMP_OUT = `Kunal(25) [Java] | Kunal(26) [Java]
skills can't be modified from outside`;

/** Memory for the Employee example. stage 1..5 follows the stepper. */
function EmpMem({ stage }: { stage: number }) {
  const sList = stage >= 3 ? "[Java, Hacking]" : "[Java]";
  return (
    <Svg w={660} h={214} label="Caller list, Employee objects and their skills list">
      <Box x={10} y={20} w={80} h={34} tone="accent" sub={["s"]} />
      <Box x={370} y={14} w={280} h={46} tone={stage === 3 ? "amber" : "plain"} label="ArrayList · CALLER'S" sub={[sList]} />
      <Arrow from={[90, 37]} to={[368, 37]} />
      {stage >= 2 && (
        <>
          <Box x={10} y={88} w={80} h={34} tone="accent" sub={["e"]} />
          <Box x={120} y={80} w={210} h={50} tone="blue" label="Employee" sub={["Kunal, 25, skills ●"]} line="8-12" code="emp-steps" />
          <Arrow from={[90, 105]} to={[118, 105]} />
          <Box x={370} y={96} w={280} h={46} tone={stage === 5 ? "red" : "green"} label="UNMODIFIABLE · EMPLOYEE'S" sub={[stage === 5 ? "add(\"Go\") → refused" : "[Java]"]} line={11} code="emp-steps" />
          <Arrow from={[330, 110]} to={[368, 116]} tone="green" head="green" />
        </>
      )}
      {stage >= 4 && (
        <>
          <Box x={10} y={164} w={80} h={34} tone="accent" sub={["older"]} />
          <Box x={120} y={156} w={210} h={50} tone="blue" label="Employee" sub={["Kunal, 26, skills ●"]} line={15} code="emp-steps" />
          <Arrow from={[90, 181]} to={[118, 181]} />
          <Arrow from={[330, 176]} to={[400, 144]} tone="green" head="green" label="same list" labelAt={[400, 178]} />
        </>
      )}
    </Svg>
  );
}

const S_BAD_CODE = `class Invoice {
    int total;
    Invoice(int total) { this.total = total; }

    int withTax()  { return total + total * 18 / 100; }            // business rule
    void print()   { System.out.println("Bill: Rs " + withTax()); } // formatting
    void save()    { System.out.println("saved to invoices.txt"); } // storage
}

public class Main {
    public static void main(String[] args) {
        Invoice inv = new Invoice(200);
        inv.print();
        inv.save();
    }
}`;

const S_BAD_OUT = `Bill: Rs 236
saved to invoices.txt`;

const S_GOOD_CODE = `class Invoice {                                  // only the money rules
    final int total;
    Invoice(int total) { this.total = total; }
    int withTax() { return total + total * 18 / 100; }
}
class InvoicePrinter {                           // only how a bill looks
    void print(Invoice inv) { System.out.println("Bill: Rs " + inv.withTax()); }
}
class InvoiceStore {                             // only where bills are kept
    void save(Invoice inv) { System.out.println("saved to invoices.txt"); }
}

public class Main {
    public static void main(String[] args) {
        Invoice inv = new Invoice(200);
        new InvoicePrinter().print(inv);
        new InvoiceStore().save(inv);
    }
}`;

const S_GOOD_OUT = `Bill: Rs 236
saved to invoices.txt`;

const O_BAD_CODE = `class Checkout {
    void pay(String type, int amount) {
        if (type.equals("upi")) {
            System.out.println("UPI: Rs " + amount);
        } else if (type.equals("card")) {
            System.out.println("Card: Rs " + amount + " + Rs 2 fee");
        }
        // a new wallet next month means editing this method again
    }
}

public class Main {
    public static void main(String[] args) {
        new Checkout().pay("upi", 240);
        new Checkout().pay("card", 240);
    }
}`;

const O_BAD_OUT = `UPI: Rs 240
Card: Rs 240 + Rs 2 fee`;

const O_GOOD_CODE = `interface PaymentMethod { void pay(int amount); }

class Upi implements PaymentMethod {
    public void pay(int amount) { System.out.println("UPI: Rs " + amount); }
}
class Card implements PaymentMethod {
    public void pay(int amount) { System.out.println("Card: Rs " + amount + " + Rs 2 fee"); }
}
class Wallet implements PaymentMethod {          // added later: a new class, no old code edited
    public void pay(int amount) { System.out.println("Wallet: Rs " + amount); }
}

class Checkout {
    void pay(PaymentMethod method, int amount) { method.pay(amount); }   // never changes
}

public class Main {
    public static void main(String[] args) {
        Checkout c = new Checkout();
        c.pay(new Upi(), 240);
        c.pay(new Card(), 240);
        c.pay(new Wallet(), 240);
    }
}`;

const O_GOOD_OUT = `UPI: Rs 240
Card: Rs 240 + Rs 2 fee
Wallet: Rs 240`;

const L_BAD_CODE = `class Rectangle {
    protected int width, height;
    void setWidth(int w)  { width = w; }
    void setHeight(int h) { height = h; }
    int area() { return width * height; }
}
class Square extends Rectangle {                 // "a square IS-A rectangle"... is it?
    @Override void setWidth(int w)  { width = w; height = w; }
    @Override void setHeight(int h) { width = h; height = h; }
}

public class Main {
    static void makeTray(Rectangle r) {          // written for Rectangle
        r.setWidth(5);
        r.setHeight(10);
        System.out.println("expected 50, got " + r.area());
    }
    public static void main(String[] args) {
        makeTray(new Rectangle());
        makeTray(new Square());
    }
}`;

const L_BAD_OUT = `expected 50, got 50
expected 50, got 100`;

const L_GOOD_CODE = `interface Shape { int area(); }

record Rectangle(int width, int height) implements Shape {
    public int area() { return width * height; }
}
record Square(int side) implements Shape {
    public int area() { return side * side; }
}

public class Main {
    public static void main(String[] args) {
        Shape[] trays = { new Rectangle(5, 10), new Square(5) };
        for (Shape s : trays) System.out.println(s + " area " + s.area());
    }
}`;

const L_GOOD_OUT = `Rectangle[width=5, height=10] area 50
Square[side=5] area 25`;

const L_PRE_CODE = `class Account {
    int balance = 5000;
    void withdraw(int amount) {                  // promise: any amount up to the balance
        balance -= amount;
        System.out.println("withdrew " + amount + ", left " + balance);
    }
}
class StudentAccount extends Account {
    @Override void withdraw(int amount) {        // demands MORE from the caller
        if (amount < 1000) throw new IllegalArgumentException("minimum 1000");
        super.withdraw(amount);
    }
}

public class Main {
    static void buyLunch(Account a) { a.withdraw(150); }   // fine for any Account... right?
    public static void main(String[] args) {
        buyLunch(new Account());
        buyLunch(new StudentAccount());
    }
}`;

const L_PRE_OUT = `withdrew 150, left 4850
Exception in thread "main" java.lang.IllegalArgumentException: minimum 1000
	at StudentAccount.withdraw(Main.java:10)
	at Main.buyLunch(Main.java:16)
	at Main.main(Main.java:19)`;

const I_BAD_CODE = `interface Machine {
    void print(String doc);
    void scan(String doc);
    void fax(String doc);
}

class BasicPrinter implements Machine {
    public void print(String doc) { System.out.println("printing " + doc); }
    public void scan(String doc)  { throw new UnsupportedOperationException("no scanner"); }
    public void fax(String doc)   { throw new UnsupportedOperationException("no fax"); }
}

public class Main {
    public static void main(String[] args) {
        Machine m = new BasicPrinter();
        m.print("menu.pdf");
        m.fax("menu.pdf");                       // compiles, then fails at run time
    }
}`;

const I_BAD_OUT = `printing menu.pdf
Exception in thread "main" java.lang.UnsupportedOperationException: no fax
	at BasicPrinter.fax(Main.java:10)
	at Main.main(Main.java:17)`;

const I_GOOD_CODE = `interface Printer { void print(String doc); }
interface Scanner { void scan(String doc); }

class BasicPrinter implements Printer {          // only what it can really do
    public void print(String doc) { System.out.println("printing " + doc); }
}
class OfficeMachine implements Printer, Scanner {   // a bigger machine takes both
    public void print(String doc) { System.out.println("printing " + doc); }
    public void scan(String doc)  { System.out.println("scanning " + doc); }
}

public class Main {
    public static void main(String[] args) {
        Printer p = new BasicPrinter();
        p.print("menu.pdf");                     // p.scan(...) would not even compile
        Scanner s = new OfficeMachine();
        s.scan("bill.pdf");
    }
}`;

const I_GOOD_OUT = `printing menu.pdf
scanning bill.pdf`;

const D_BAD_CODE = `class MySqlOrderStore {
    void save(String order) { System.out.println("MySQL saved " + order); }
}

class OrderService {                             // high-level: the business rule
    private final MySqlOrderStore store = new MySqlOrderStore();   // tied to one database
    void placeOrder(String order) {
        if (order.isBlank()) return;
        store.save(order);
    }
}

public class Main {
    public static void main(String[] args) {
        new OrderService().placeOrder("2 buns");
    }
}`;

const D_BAD_OUT = `MySQL saved 2 buns`;

const D_GOOD_CODE = `// The high-level side owns this interface and says what it needs.
interface OrderStore { void save(String order); }

class OrderService {
    private final OrderStore store;
    OrderService(OrderStore store) { this.store = store; }   // handed in: dependency injection
    void placeOrder(String order) {
        if (order.isBlank()) return;
        store.save(order);
    }
}

// Low-level details depend on the same interface.
class MySqlOrderStore implements OrderStore {
    public void save(String order) { System.out.println("MySQL saved " + order); }
}
class FakeOrderStore implements OrderStore {     // for tests: no database needed
    public void save(String order) { System.out.println("fake saved " + order); }
}

public class Main {
    public static void main(String[] args) {
        new OrderService(new MySqlOrderStore()).placeOrder("2 buns");
        new OrderService(new FakeOrderStore()).placeOrder("1 cake");
    }
}`;

const D_GOOD_OUT = `MySQL saved 2 buns
fake saved 1 cake`;

const BUILDER_CODE = `class CakeOrder {
    private final String flavour;                // required
    private final int kg;                        // optional, default 1
    private final String message;                // optional, default none

    private CakeOrder(Builder b) { flavour = b.flavour; kg = b.kg; message = b.message; }

    static class Builder {
        private final String flavour;
        private int kg = 1;
        private String message = "";
        Builder(String flavour) { this.flavour = flavour; }
        Builder kg(int kg)           { this.kg = kg; return this; }      // return this: calls chain
        Builder message(String m)    { this.message = m; return this; }
        CakeOrder build()            { return new CakeOrder(this); }
    }

    @Override public String toString() { return kg + " kg " + flavour + (message.isEmpty() ? "" : " \\"" + message + "\\""); }
}

public class Main {
    public static void main(String[] args) {
        CakeOrder a = new CakeOrder.Builder("chocolate").kg(2).message("Happy birthday").build();
        CakeOrder b = new CakeOrder.Builder("vanilla").build();
        System.out.println(a);
        System.out.println(b);
    }
}`;

const BUILDER_OUT = `2 kg chocolate "Happy birthday"
1 kg vanilla`;

const STRATEGY_CODE = `interface Discount { int apply(int price); }

class Checkout {
    private Discount discount = price -> price;          // default: no discount
    void setDiscount(Discount d) { discount = d; }       // swap the strategy at run time
    int total(int price) { return discount.apply(price); }
}

public class Main {
    public static void main(String[] args) {
        Checkout c = new Checkout();
        System.out.println(c.total(500));
        c.setDiscount(price -> price * 90 / 100);        // festival: 10% off
        System.out.println(c.total(500));
        c.setDiscount(price -> Math.max(0, price - 100)); // coupon: Rs 100 off
        System.out.println(c.total(500));
    }
}`;

const STRATEGY_OUT = `500
450
400`;

const OBSERVER_CODE = `import java.util.*;

interface OrderListener { void onOrder(String order); }

class OrderBoard {
    private final List<OrderListener> listeners = new ArrayList<>();
    void subscribe(OrderListener l) { listeners.add(l); }
    void place(String order) {
        System.out.println("board: " + order);
        for (OrderListener l : listeners) l.onOrder(order);   // tell everyone who asked
    }
}

public class Main {
    public static void main(String[] args) {
        OrderBoard board = new OrderBoard();
        board.subscribe(o -> System.out.println("kitchen: start " + o));
        board.subscribe(o -> System.out.println("sms: your " + o + " is confirmed"));
        board.place("2 buns");
    }
}`;

const OBSERVER_OUT = `board: 2 buns
kitchen: start 2 buns
sms: your 2 buns is confirmed`;

const EX_NOTIFY_CODE = `interface Channel { void send(String msg); }

class Email implements Channel {
    public void send(String msg) { System.out.println("email: " + msg); }
}
class Sms implements Channel {
    public void send(String msg) { System.out.println("sms: " + msg); }
}
class WhatsApp implements Channel {
    public void send(String msg) { System.out.println("whatsapp: " + msg); }
}

class Notifier {
    void notify(Channel ch, String msg) { ch.send(msg); }
}

public class Main {
    public static void main(String[] args) {
        Notifier n = new Notifier();
        n.notify(new Email(), "order ready");
        n.notify(new Sms(), "order ready");
        n.notify(new WhatsApp(), "order ready");
    }
}`;

const EX_NOTIFY_OUT = `email: order ready
sms: order ready
whatsapp: order ready`;

const EX_DIP_CODE = `interface TemperatureSource { int celsius(); }

class WeatherApp {
    private final TemperatureSource source;
    WeatherApp(TemperatureSource source) { this.source = source; }
    String advice() { return source.celsius() > 35 ? "carry water" : "enjoy the day"; }
}

class FakeSource implements TemperatureSource {
    private final int value;
    FakeSource(int value) { this.value = value; }
    public int celsius() { return value; }
}

public class Main {
    public static void main(String[] args) {
        System.out.println(new WeatherApp(new FakeSource(40)).advice());
        System.out.println(new WeatherApp(new FakeSource(25)).advice());
    }
}`;

const EX_DIP_OUT = `carry water
enjoy the day`;

const EX_PIZZA_CODE = `class Pizza {
    private final String size;
    private final boolean cheese;
    private final String topping;
    private Pizza(Builder b) { size = b.size; cheese = b.cheese; topping = b.topping; }

    static class Builder {
        private final String size;
        private boolean cheese = false;
        private String topping = "none";
        Builder(String size) { this.size = size; }
        Builder cheese()            { cheese = true; return this; }
        Builder topping(String t)   { topping = t; return this; }
        Pizza build()               { return new Pizza(this); }
    }
    @Override public String toString() { return size + ", cheese=" + cheese + ", topping=" + topping; }
}

public class Main {
    public static void main(String[] args) {
        System.out.println(new Pizza.Builder("large").cheese().topping("paneer").build());
        System.out.println(new Pizza.Builder("small").build());
    }
}`;

const EX_PIZZA_OUT = `large, cheese=true, topping=paneer
small, cheese=false, topping=none`;

const EX_SIZE_CODE = `enum Size {
    SMALL(200), MEDIUM(350), LARGE(500);

    private final int ml;
    Size(int ml) { this.ml = ml; }
    int ml() { return ml; }
    int price() { return ml / 10; }              // Rs 1 per 10 ml
}

public class Main {
    public static void main(String[] args) {
        for (Size s : Size.values()) {
            System.out.println(s + " " + s.ml() + " ml, Rs " + s.price());
        }
    }
}`;

const EX_SIZE_OUT = `SMALL 200 ml, Rs 20
MEDIUM 350 ml, Rs 35
LARGE 500 ml, Rs 50`;

const EX_OP_CODE = `enum Op {
    PLUS("+")  { int apply(int a, int b) { return a + b; } },
    MINUS("-") { int apply(int a, int b) { return a - b; } },
    TIMES("*") { int apply(int a, int b) { return a * b; } };

    final String symbol;
    Op(String symbol) { this.symbol = symbol; }
    abstract int apply(int a, int b);            // every constant must fill this in
}

public class Main {
    public static void main(String[] args) {
        for (Op op : Op.values()) {
            System.out.println("6 " + op.symbol + " 3 = " + op.apply(6, 3));
        }
    }
}`;

const EX_OP_OUT = `6 + 3 = 9
6 - 3 = 3
6 * 3 = 18`;

const EX_ENUMMAP_CODE = `import java.util.*;

enum Day { MON, TUE, WED, THU, FRI, SAT, SUN }

public class Main {
    public static void main(String[] args) {
        Day[] orders = {Day.MON, Day.SAT, Day.SAT, Day.SUN, Day.MON, Day.SAT};
        Map<Day, Integer> perDay = new EnumMap<>(Day.class);
        for (Day d : orders) perDay.merge(d, 1, Integer::sum);
        System.out.println(perDay);
    }
}`;

const EX_ENUMMAP_OUT = `{MON=2, SAT=3, SUN=1}`;

const EX_MONEY_CODE = `record Money(int rupees) {
    Money {
        if (rupees < 0) throw new IllegalArgumentException("negative money");
    }
    Money plus(Money other) { return new Money(rupees + other.rupees); }
}

public class Main {
    public static void main(String[] args) {
        Money a = new Money(120), b = new Money(80);
        System.out.println(a.plus(b));
        System.out.println(a.equals(new Money(120)));
        try {
            new Money(-5);
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }
    }
}`;

const EX_MONEY_OUT = `Money[rupees=200]
true
negative money`;

const EX_PAY_CODE = `sealed interface Payment permits Upi, Card, Cash {}
record Upi(String id) implements Payment {}
record Card(String last4) implements Payment {}
record Cash() implements Payment {}

public class Main {
    static int fee(Payment p, int amount) {
        return switch (p) {
            case Upi u  -> 0;
            case Card c -> amount * 2 / 100;
            case Cash c -> 0;
        };
    }
    public static void main(String[] args) {
        System.out.println(fee(new Upi("asha@upi"), 500));
        System.out.println(fee(new Card("4242"), 500));
        System.out.println(fee(new Cash(), 500));
    }
}`;

const EX_PAY_OUT = `0
10
0`;

function DesignBody() {
  return (
    <>
      <Scenario
        title="An HR system's employee records"
        cast={[
          ["Employee", "an immutable employee record: name, age, skills"],
          ["Main", "HR code that builds a record, keeps editing its own skills list, and ages an employee by a year"],
        ]}
      >
        <p>
          HR builds an employee from a skills list it keeps using afterwards. Later it adds "Hacking" to that list and tries to
          sneak "Go" in through the getter. Neither should touch the stored record. A birthday doesn't edit the record either:
          it produces a new one.
        </p>
      </Scenario>
      <p>
        This is what interviewers at product companies actually check once you know the syntax: can you design classes that
        are hard to misuse?
      </p>

      <h2>Recipe for an immutable class</h2>
      <Points>
        <li>Make the class <code>final</code> (<L code="emp" line={3} />), so no subclass can add mutable behaviour.</li>
        <li>Make every field <code>private final</code> (<L code="emp" line="4-6" />), and set them all in the constructor.</li>
        <li>
          Provide no setters. A "change" returns a <strong>new</strong> object (<code>withAge(26)</code>, <L code="emp" line={15} />),
          as <code>String</code> and <code>LocalDate</code> do.
        </li>
        <li>
          Defensively copy mutable inputs on the way in (<L code="emp" line={11} />), and never hand out a mutable field on the
          way out (<L code="emp" line={14} />).
        </li>
      </Points>
      <Code id="emp" code={EMP_CODE} hl="11" output={EMP_OUT} />

      <h2>Watch the copy protect the object</h2>
      <Stepper code="emp-steps" after={<Code id="emp-steps" code={EMP_CODE} output={EMP_OUT} />}>
        <Step line={21} caption={<>The caller builds its own mutable <code>ArrayList</code> holding "Java".</>}>
          <EmpMem stage={1} />
        </Step>
        <Step line="11,22" caption={<>The constructor doesn't keep the caller's list. <code>List.copyOf</code> makes a <strong>separate, unmodifiable</strong> list. Two lists now exist.</>}>
          <EmpMem stage={2} />
        </Step>
        <Step line={23} caption={<>The caller adds "Hacking" to its own list. The employee's copy is a different object, so it still says <code>[Java]</code>.</>}>
          <EmpMem stage={3} />
        </Step>
        <Step line="15,24" caption={<><code>withAge(26)</code> builds a new Employee. Its <code>List.copyOf</code> gets an already-unmodifiable list and returns that same list, so both employees share it. Safe, since nobody can change it.</>}>
          <EmpMem stage={4} />
        </Step>
        <Step line="14,27" caption={<>The getter hands out the unmodifiable list. <code>add("Go")</code> throws <code>UnsupportedOperationException</code>, caught on <L code="emp-steps" line="28-29" />.</>}>
          <EmpMem stage={5} />
        </Step>
      </Stepper>

      <Compare>
        <Side kind="bad" title="Without the copy">
          <Code
            id="emp-bad"
            code={`import java.util.*;

final class Employee {
    private final List<String> skills;
    Employee(List<String> skills) { this.skills = skills; }   // keeps the caller's list
    List<String> skills() { return skills; }
}

public class Main {
    public static void main(String[] args) {
        List<String> s = new ArrayList<>(List.of("Java"));
        Employee e = new Employee(s);
        s.add("Hacking");
        e.skills().add("Go");
        System.out.println(e.skills());
    }
}`}
            hl="5"
            output={`[Java, Hacking, Go]`}
          />
          <p>
            <code>final</code> only stops the field from pointing elsewhere. The list it points at is the caller's, so both
            leaks get in.
          </p>
        </Side>
        <Side kind="good" title="With List.copyOf">
          <Code id="emp-good" code={`this.skills = List.copyOf(skills);`} hl="1" />
          <p>
            One line closes both holes: the caller's later edits can't reach the copy, and the copy itself rejects{" "}
            <code>add</code>. The record <code>User</code> in the <a href="#/oop-java/records-sealed">previous lesson</a> does the
            same in its compact constructor.
          </p>
        </Side>
      </Compare>

      <p>
        Why bother: immutable objects can be shared between threads without locks, are safe as <code>HashMap</code> keys, and
        can never be in a half-updated state.
      </p>

      <h2>SOLID: five rules for classes that are easy to change</h2>
      <p>
        SOLID is five design rules, named by their first letters. Each one is about the same worry: when the requirements
        change next month, how much old code do you have to touch? Below, each rule gets a "before" that breaks it and an
        "after" that follows it, all in the bakery's billing code.
      </p>
      <Table
        head={["Letter", "Rule", "In one line"]}
        rows={[
          [<strong>S</strong>, "Single responsibility", "A class should have one reason to change"],
          [<strong>O</strong>, "Open/closed", "Add new behaviour by adding classes, not editing old ones"],
          [<strong>L</strong>, "Liskov substitution", "A child must work anywhere its parent is expected"],
          [<strong>I</strong>, "Interface segregation", "Many small interfaces beat one fat one"],
          [<strong>D</strong>, "Dependency inversion", "Business rules and details both depend on an interface the business side owns"],
        ]}
      />

      <h3>S · Single responsibility</h3>
      <p>
        "One reason to change" means one group of people who might ask for a change. Tax rules come from accounts, the bill's
        look from the shop owner, storage from whoever runs the server. If one class holds all three, every request edits the
        same file.
      </p>
      <Compare>
        <Side kind="bad" title="Before: one class, three jobs">
          <Code id="s-bad" code={S_BAD_CODE} hl="5-7" output={S_BAD_OUT} />
        </Side>
        <Side kind="good" title="After: one job each">
          <Code id="s-good" code={S_GOOD_CODE} hl="1,6,9" output={S_GOOD_OUT} />
        </Side>
      </Compare>

      <h3>O · Open/closed</h3>
      <p>
        "Open for extension, closed for modification." When a new payment type arrives, you should be able to add it without
        reopening code that already works and is already tested.
      </p>
      <Compare>
        <Side kind="bad" title="Before: an if/else that grows">
          <Code id="o-bad" code={O_BAD_CODE} hl="3,5,8" output={O_BAD_OUT} />
        </Side>
        <Side kind="good" title="After: one class per payment">
          <Code id="o-good" code={O_GOOD_CODE} hl="9-11,14" output={O_GOOD_OUT} />
        </Side>
      </Compare>
      <p>
        <code>Wallet</code> was added as a new class, and <code>Checkout</code> on <L code="o-good" line={14} /> never changed.
        Each payment class is a <strong>strategy</strong>: one interchangeable way of doing a job. The <a href="#/oop-java/patterns">next lesson</a> covers that pattern.
      </p>

      <h3>L · Liskov substitution</h3>
      <p>
        Any code written for a parent type must keep working when you hand it a child. Inheritance says a child "is-a"
        parent; Liskov says that promise must hold for <em>behaviour</em>, not just for the class names.
      </p>
      <p>
        The classic example: in maths a square is a rectangle, so <code>Square extends Rectangle</code> looks right. But a{" "}
        <code>Rectangle</code> lets you set width and height separately, and a square can't honour that.
      </p>
      <Code id="l-bad" code={L_BAD_CODE} hl="8-9,14-16" output={L_BAD_OUT} />
      <p>
        <code>makeTray</code> was written for rectangles and is correct for them. Handed a <code>Square</code>,{" "}
        <code>setHeight(10)</code> secretly changes the width too, so the area is 100, not 50. Nothing failed to compile; the
        child just broke the parent's promise.
      </p>
      <p>
        A useful way to say what the promise is: every method has a <strong>precondition</strong> (what it needs from the
        caller before it runs) and a <strong>postcondition</strong> (what it guarantees after). A child may ask for less and
        promise more, never the other way round.
      </p>
      <Points>
        <li>
          <strong>Postcondition broken</strong>: <code>Rectangle.setWidth</code> promises "width changes, height stays".{" "}
          <code>Square.setWidth</code> changes the height too, so it promises less.
        </li>
        <li>
          <strong>Precondition broken</strong>: <code>Account.withdraw</code> accepts any amount up to the balance. A child that
          demands at least Rs 1000 asks for more, and code written for <code>Account</code> blows up:
        </li>
      </Points>
      <Code id="l-pre" code={L_PRE_CODE} hl="10" outputKind="runtime" output={L_PRE_OUT} />
      <p>
        The fix is usually to stop forcing the "is-a". Make <code>Rectangle</code> and <code>Square</code> siblings under a
        small interface, with no setters to disagree about:
      </p>
      <Code id="l-good" code={L_GOOD_CODE} hl="1" output={L_GOOD_OUT} />

      <h3>I · Interface segregation</h3>
      <p>
        No class should be forced to implement methods it can't support. A fat interface makes small classes write fake
        methods that throw, and callers only find out at run time.
      </p>
      <Compare>
        <Side kind="bad" title="Before: one interface for every machine">
          <Code id="i-bad" code={I_BAD_CODE} hl="9-10,17" outputKind="runtime" output={I_BAD_OUT} />
        </Side>
        <Side kind="good" title="After: small interfaces, take what you need">
          <Code id="i-good" code={I_GOOD_CODE} hl="1-2,7" output={I_GOOD_OUT} />
        </Side>
      </Compare>
      <p>
        With small interfaces the mistake moves from run time to compile time: a <code>Printer</code> variable has no{" "}
        <code>scan</code> method to call by accident.
      </p>

      <h3>D · Dependency inversion</h3>
      <p>
        Two words first. <strong>High-level</strong> code holds the business rules ("an empty order isn't saved").{" "}
        <strong>Low-level</strong> code holds details that could be swapped (MySQL, a file, a fake for tests).
      </p>
      <p>
        Dependency inversion says: the high-level code should not depend on the low-level code. Both should depend on an{" "}
        <strong>interface</strong>, and that interface belongs to the high-level side: it describes what the business code
        needs, in its own words. The details then implement it. The arrow of dependency now points from the details up to the
        business rules, which is the "inversion".
      </p>
      <Compare>
        <Side kind="bad" title="Before: the rule depends on MySQL">
          <Code id="d-bad" code={D_BAD_CODE} hl="6" output={D_BAD_OUT} />
        </Side>
        <Side kind="good" title="After: both depend on OrderStore">
          <Code id="d-good" code={D_GOOD_CODE} hl="2,6" output={D_GOOD_OUT} />
        </Side>
      </Compare>
      <Flow
        caption={<>Before, <code>OrderService</code> pointed straight at MySQL. After, both MySQL and the fake point at <code>OrderStore</code>, which sits with the business code.</>}
        chart={`flowchart LR
  subgraph high["Business side"]
    OS["OrderService"] --> ST["interface OrderStore"]
  end
  MY["MySqlOrderStore"] -. implements .-> ST
  FK["FakeOrderStore"] -. implements .-> ST`}
      />
      <Callout kind="trap" title="Trap · DIP is not the same as dependency injection">
        <p>
          <strong>Dependency injection</strong> (DI) only means an object receives what it needs from outside, here through the
          constructor on <L code="d-good" line={6} />, instead of creating it with <code>new</code>. It is one common{" "}
          <em>way</em> to achieve dependency inversion. You could inject a concrete <code>MySqlOrderStore</code> and still
          break DIP, because the business class would still depend on MySQL. The interface, owned by the business side, is
          what makes it inversion.
        </p>
      </Callout>

      <h2>Seven habits</h2>
      <Points>
        <li>Keep fields private.</li>
        <li>
          Let the object enforce its own rules: <code>account.withdraw(500)</code>, never <code>account.balance = -500</code>.
        </li>
        <li>Prefer immutability; add setters only when something truly must change.</li>
        <li>Keep classes focused. A "User + Payment + Email + DB" class is a god object.</li>
        <li>
          Program to interfaces: <code>{"List<String> names = new ArrayList<>();"}</code>
        </li>
        <li>Prefer composition to deep hierarchies. If a hierarchy is more than about three levels deep, reconsider it.</li>
        <li>
          Aim for <strong>high cohesion</strong> (a class's parts belong together) and <strong>low coupling</strong> (classes
          depend on each other as little as possible).
        </li>
      </Points>

      <h2>Practice</h2>
      <Exercise
        title="Write it"
        hint={<>One interface with <code>send(String msg)</code>, one class per channel.</>}
        solution={<Code id="ex-notify" code={EX_NOTIFY_CODE} output={EX_NOTIFY_OUT} />}
      >
        <p>
          A <code>Notifier</code> has <code>if (type.equals("email")) ... else if (type.equals("sms")) ...</code>. Rewrite it so
          that adding WhatsApp means adding one class and editing nothing. Show all three channels working.
        </p>
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>The interface lives with <code>WeatherApp</code>; the constructor receives it.</>}
        solution={<Code id="ex-dip" code={EX_DIP_CODE} output={EX_DIP_OUT} />}
      >
        <p>
          A <code>WeatherApp</code> says "carry water" above 35 °C, otherwise "enjoy the day". Write it so it depends on a{" "}
          <code>TemperatureSource</code> interface, then test both answers with a fake source that returns a fixed number.
        </p>
      </Exercise>

      <Recap
        items={[
          <>Immutable = <code>final</code> class, <code>private final</code> fields, no setters, "changes" return new objects.</>,
          <><code>final</code> on a field freezes the reference, not the object. Copy mutable inputs in, never hand them out.</>,
          <>SOLID: one job per class, extend by adding classes, children keep the parent's promises, small interfaces, depend on interfaces the business side owns.</>,
          <>Dependency injection is one way to get dependency inversion, not the same thing.</>,
          <>Habits: private fields, objects enforce their own rules, small focused classes, program to interfaces.</>,
        ]}
      />
    </>
  );
}

function PatternsBody() {
  return (
    <>
      <Scenario
        title="The bakery's checkout and order board"
        cast={[
          ["Checkout", "works out the bill; the discount rule changes with the season"],
          ["OrderBoard", "shows new orders and tells the kitchen and the SMS service"],
          ["CakeOrder", "a cake with one required choice (flavour) and several optional ones"],
        ]}
      >
        <p>
          The bakery's code keeps meeting the same three problems. The discount rule changes every few weeks. Several parts of
          the shop need to hear about each new order. And a cake order has so many optional extras that its constructor is a
          mess. Each problem has a well-known shape of solution.
        </p>
      </Scenario>
      <p>
        A <strong>design pattern</strong> is a named, reusable shape of code for a problem that keeps coming up. Knowing the
        names lets you say "use a builder here" instead of explaining the whole idea. Interviews ask you to name a pattern,
        say what problem it solves, and write a small one.
      </p>

      <h2>Template Method: you already wrote one</h2>
      <p>
        A <code>final</code> method in a parent fixes the order of the steps and calls abstract steps that each child fills in.
        You built it as <code>lifePlan()</code> in <a href="#/oop-java/abstract">Abstract Classes</a>. Go back to that lesson
        if the idea feels fuzzy; the patterns below build on the same trick of coding against a parent type or interface.
      </p>

      <h2>Strategy: swap how a job is done</h2>
      <p>
        The checkout needs a discount rule, and the rule changes with the season. Put the rule behind an interface and hand
        the checkout whichever one applies. With a one-method interface, a lambda is enough.
      </p>
      <Code id="strategy" code={STRATEGY_CODE} hl="5,13,15" output={STRATEGY_OUT} />
      <p>
        <code>Checkout</code> never changes when a new offer arrives. <L code="strategy" line={5} /> swaps the rule while the
        program runs, and each lambda on <L code="strategy" line={13} /> and <L code="strategy" line={15} /> is one strategy.
      </p>
      <Flow
        caption={<>One checkout, many interchangeable rules. Adding a new offer means writing one more lambda, not editing <code>Checkout</code>.</>}
        chart={`flowchart LR
  C["Checkout"] --> D["interface Discount"]
  N["no discount"] -. implements .-> D
  F["festival: 10% off"] -. implements .-> D
  K["coupon: Rs 100 off"] -. implements .-> D`}
      />

      <h2>Observer: tell everyone who asked</h2>
      <p>
        When an order is placed, the kitchen and the SMS service both need to know. The order board shouldn't know about
        either of them; it keeps a list of listeners and calls each one.
      </p>
      <Code id="observer" code={OBSERVER_CODE} hl="7,10" output={OBSERVER_OUT} />
      <p>
        Adding a third listener (say, a sales report) is one more <code>subscribe</code> call. <code>OrderBoard</code> never
        changes: that is the open/closed rule from <a href="#/oop-java/design">the previous lesson</a>.
      </p>
      <Flow
        caption={<>The board knows only the <code>OrderListener</code> interface. Each listener subscribed itself.</>}
        chart={`flowchart LR
  B["OrderBoard.place"] --> K["kitchen listener"]
  B --> M["sms listener"]
  B -. "later: one more subscribe" .-> R["sales report"]`}
      />

      <h2>Builder: many optional fields</h2>
      <p>
        A cake order needs a flavour; weight and message are optional. A constructor for every mix of options gets out of hand
        fast. A builder collects the options one call at a time, then makes the finished object, which can stay immutable.
      </p>
      <Code id="builder" code={BUILDER_CODE} hl="13-14,23" output={BUILDER_OUT} />
      <p>
        Each setter on the builder returns <code>this</code> (<L code="builder" line="13-14" />), so the calls chain on{" "}
        <L code="builder" line={23} />. <code>StringBuilder</code> chains calls the same way.
      </p>

      <Callout kind="trap" title="Trap · List.of is not the Factory Method pattern">
        <p>
          <code>List.of(...)</code>, <code>Integer.valueOf(...)</code> and <code>getInstance()</code> are{" "}
          <strong>static factory methods</strong>: static methods that return an object instead of making you call{" "}
          <code>new</code>. They can cache (like <code>Integer.valueOf</code>) or return a hidden class. The GoF{" "}
          <strong>Factory Method</strong> pattern is different: a parent class declares a method that creates an object, and
          each subclass overrides it to decide which class to create.
        </p>
      </Callout>

      <h2>Patterns you've already met</h2>
      <Table
        head={["Pattern", "Where it appeared in this course"]}
        rows={[
          ["Singleton", <>OOP 2 · <a href="#/oop-java/singleton">Singleton</a> (holder idiom, enum)</>],
          ["Strategy", <>Comparators and the <code>Operation</code> lambdas (OOP 6); NiceCar's swappable engine (OOP 5); the discount rules above</>],
          ["Template method", <>A <code>final</code> method in a parent fixes the order of the steps and calls abstract steps the children fill in. See <code>Parent</code> in <a href="#/oop-java/abstract">Abstract Classes</a>, whose children supply <code>career()</code></>],
          ["Iterator", <>Every <code>for (T x : collection)</code> (<a href="#/oop-java/collections">Lists, Sets and Maps</a>)</>],
          ["Builder", <><code>CakeOrder.Builder</code> above; <code>StringBuilder</code> is a builder-style fluent API</>],
          ["Observer", <>The order board above; button click listeners in any UI library</>],
        ]}
      />

      <h2>Practice</h2>
      <Exercise
        title="Write it"
        hint={<>A static nested <code>Builder</code> whose setters <code>return this</code>, and a private constructor on <code>Pizza</code>.</>}
        solution={<Code id="ex-pizza" code={EX_PIZZA_CODE} output={EX_PIZZA_OUT} />}
      >
        <p>
          Write an immutable <code>Pizza</code> with a required size and optional cheese (default off) and topping (default
          "none"), built with a builder: <code>new Pizza.Builder("large").cheese().topping("paneer").build()</code>.
        </p>
      </Exercise>
      <Exercise
        title="Write it · a swappable shipping rule"
        hint={<>A one-method interface <code>ShippingRule</code>, a <code>Courier</code> that receives it in its constructor, and one lambda per rule.</>}
        solution={<Code id="ex-ship" code={`interface ShippingRule { int cost(int kg); }

class Courier {
    private final ShippingRule rule;
    Courier(ShippingRule rule) { this.rule = rule; }     // the strategy comes from outside
    int quote(int kg) { return rule.cost(kg); }
}

public class Main {
    public static void main(String[] args) {
        Courier standard = new Courier(kg -> 50 * kg);
        Courier express = new Courier(kg -> 100 + 80 * kg);
        System.out.println(standard.quote(3));
        System.out.println(express.quote(3));
    }
}`} output={`150\n340`} />}
      >
        <p>
          A courier charges Rs 50 per kg for standard delivery, and Rs 100 plus Rs 80 per kg for express. Use the Strategy
          pattern so a new rule needs no change to <code>Courier</code>. Print the price of a 3 kg parcel both ways.
        </p>
      </Exercise>

      <Recap
        items={[
          <>A design pattern is a named shape of code for a problem that keeps coming up.</>,
          <>Template Method: a <code>final</code> parent method fixes the steps; children fill them in.</>,
          <>Strategy swaps a rule behind an interface; a lambda is enough when the interface has one method.</>,
          <>Observer keeps a list of listeners and calls each one; adding a listener changes nothing else.</>,
          <>Builder handles many optional fields and keeps the result immutable. Static factory methods are not the Factory Method pattern.</>,
        ]}
      />
    </>
  );
}

const MODERN = "Modern Java";
const OOP7 = "OOP 7 · Collections & Enums";

export const COLLECTIONS: Lesson[] = [
  {
    id: "collections",
    title: "Lists, Sets and Maps",
    module: OOP7,
    heading: "Lists, Sets and Maps",
    lede: "Java's ready-made collections: which list, set or map to pick, and the three mistakes (remove(1), removing in a loop, adding to List.of) that catch everyone.",
    meta: (
      <span>
        <b>Level:</b> Intermediate
      </span>
    ),
    Body: CollectionsBody,
  },
  {
    id: "hashmap",
    title: "How HashMap works",
    module: OOP7,
    heading: "How HashMap works",
    lede: "hashCode picks a bucket, equals finds the key inside it. Follow three real keys through put, get, a collision and a resize.",
    meta: (
      <span>
        <b>Needs:</b> <a href="#/oop-java/object-class">Object Class</a> (equals and hashCode) · <b>Level:</b> Intermediate
      </span>
    ),
    Body: HashMapBody,
  },
  {
    id: "enums",
    title: "Enums",
    module: OOP7,
    heading: "Enums are classes",
    lede: "An enum is a class with a fixed set of objects created for you, one per constant. Because it's a class, it can have fields, constructors, methods and interfaces.",
    meta: (
      <>
        <span>
          <b>Also in:</b> Notion "Enum Classes in Java"
        </span>
        <span>
          <b>Level:</b> Intermediate
        </span>
      </>
    ),
    Body: EnumsBody,
  },
  {
    id: "records-sealed",
    title: "Records & Sealed Classes",
    module: MODERN,
    heading: "Records and sealed classes",
    lede: "Two features from Java 16–17 that older Java courses predate. Both now come up in interviews for Java roles.",
    meta: (
      <>
        <span>
          <b>Source:</b> Notion "Records in Java", "Sealed Classes in Java"
        </span>
        <span>
          <b>Needs:</b> Java 16+ (records), Java 17+ (sealed), Java 21 (pattern switch)
        </span>
        <span>
          <b>Level:</b> Intermediate
        </span>
      </>
    ),
    Body: RecordsSealedBody,
  },
  {
    id: "design",
    title: "Immutability & SOLID",
    module: MODERN,
    heading: "Immutability and SOLID",
    lede: "What interviewers at product companies actually check once you know the syntax: can you design classes that are hard to misuse?",
    meta: (
      <>
        <span>
          <b>Source:</b> Notion "Immutable Objects &amp; Design Habits", GFG interview list, senior interview research
        </span>
        <span>
          <b>Level:</b> Advanced
        </span>
      </>
    ),
    Body: DesignBody,
  },
  {
    id: "patterns",
    title: "Design patterns",
    module: MODERN,
    heading: "Design patterns: Strategy, Observer, Builder",
    lede: "Three named shapes of code that interviewers ask you to write, plus the Template Method you already know and the static-factory mix-up.",
    meta: (
      <>
        <span>
          <b>Needs:</b> <a href="#/oop-java/interfaces">Interfaces</a>, <a href="#/oop-java/comparing-lambdas">lambdas</a>
        </span>
        <span>
          <b>Level:</b> Advanced
        </span>
      </>
    ),
    Body: PatternsBody,
  },
];
