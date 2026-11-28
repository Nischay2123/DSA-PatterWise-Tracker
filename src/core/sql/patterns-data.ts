// Extra tables for the SQL-4 pattern lessons, on top of the company dataset
// (data.ts). Small on purpose: every row fits on screen, so every step of
// every pattern can be shown. The people are the shop's customers; the same
// four names appear in orders, logins and events.
// Deliberate quirks, each one a lesson:
//   orders   – two orders on the same day (ROWS vs RANGE), Diya never orders
//              (anti-join, cartesian fill), March has one order (pivot gaps).
//   logins   – no primary key, Arjun logged in twice on 2 Mar (dedup with ctid,
//              and the duplicate that breaks gaps & islands).
//   events   – event 4 is a retry copy of event 3 (dedup), gaps of 45 and 70
//              minutes (sessions), Diya only views (funnel drop-off).
//   meetings – overlaps, a meeting that touches another at 10:00 (not an
//              overlap), and an all-hands that swallows two meetings.
//   weather  – 4 Mar is missing (self-join vs LAG).
//   monthly_sales – 16 months (Jan 2025 – Apr 2026) for year-over-year growth;
//              the 2026 months equal the monthly totals of orders.
//   seats    – 5 students, an odd count (LC 626 seat swap).
//   cab_users + trips – a tiny LC 262: a banned client and a banned driver.
// events.ts and the meeting times are plain timestamp, not timestamptz: one
// shop, one time zone, readable output. The SQL comment says so for learners.

export const PATTERNS_SQL = `DROP TABLE IF EXISTS orders, logins, events, meetings, weather,
  monthly_sales, seats, trips, cab_users, customers;

CREATE TABLE customers (
  id   int  PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE orders (
  id          int  PRIMARY KEY,
  customer_id int  NOT NULL REFERENCES customers(id),
  amount      int  NOT NULL,
  ordered_at  date NOT NULL
);

-- No primary key on purpose: a user can log in twice on one day.
CREATE TABLE logins (
  user_id    int  NOT NULL REFERENCES customers(id),
  login_date date NOT NULL
);

-- Plain timestamp (no time zone) on purpose: every click comes from one shop
-- in one time zone, so the times read exactly as typed. A real event log that
-- collects clicks from many time zones should use timestamptz instead.
CREATE TABLE events (
  id      int       PRIMARY KEY,
  user_id int       NOT NULL REFERENCES customers(id),
  event   text      NOT NULL,          -- 'view' | 'cart' | 'buy'
  ts      timestamp NOT NULL
);

CREATE TABLE meetings (
  id     int       PRIMARY KEY,
  room   text      NOT NULL,
  title  text      NOT NULL,
  starts timestamp NOT NULL,
  ends   timestamp NOT NULL
);

CREATE TABLE weather (
  day  date PRIMARY KEY,
  temp int  NOT NULL
);

-- One row per month: 2025 history plus the 2026 months from orders.
CREATE TABLE monthly_sales (
  month   date PRIMARY KEY,
  revenue int  NOT NULL
);

CREATE TABLE seats (
  id      int  PRIMARY KEY,
  student text NOT NULL
);

CREATE TABLE cab_users (
  id     int     PRIMARY KEY,
  name   text    NOT NULL,
  role   text    NOT NULL,          -- 'client' | 'driver'
  banned boolean NOT NULL
);

CREATE TABLE trips (
  id        int  PRIMARY KEY,
  client_id int  NOT NULL REFERENCES cab_users(id),
  driver_id int  NOT NULL REFERENCES cab_users(id),
  status    text NOT NULL,          -- 'completed' | 'cancelled_by_client' | 'cancelled_by_driver'
  day       date NOT NULL
);

INSERT INTO customers VALUES
  (1, 'Arjun'), (2, 'Bela'), (3, 'Chirag'), (4, 'Diya');

INSERT INTO orders VALUES
  (1, 1,  400, '2026-01-05'),
  (2, 2,  600, '2026-01-20'),
  (3, 1,  500, '2026-02-03'),
  (4, 3,  700, '2026-02-03'),
  (5, 2,  300, '2026-02-25'),
  (6, 3, 1200, '2026-03-10'),
  (7, 1,  800, '2026-04-02'),
  (8, 2, 1000, '2026-04-15');

INSERT INTO logins VALUES
  (1, '2026-03-01'), (1, '2026-03-02'), (1, '2026-03-02'),
  (1, '2026-03-03'), (1, '2026-03-05'), (1, '2026-03-06'),
  (2, '2026-03-01'), (2, '2026-03-04'),
  (3, '2026-03-02'), (3, '2026-03-03'), (3, '2026-03-04'), (3, '2026-03-05');

INSERT INTO events VALUES
  ( 1, 1, 'view', '2026-03-10 09:00'),
  ( 2, 1, 'cart', '2026-03-10 09:10'),
  ( 3, 1, 'buy',  '2026-03-10 09:20'),
  ( 4, 1, 'buy',  '2026-03-10 09:20'),
  ( 5, 1, 'view', '2026-03-10 10:30'),
  ( 6, 2, 'view', '2026-03-10 09:05'),
  ( 7, 2, 'view', '2026-03-10 09:50'),
  ( 8, 2, 'cart', '2026-03-10 10:00'),
  ( 9, 3, 'view', '2026-03-10 11:00'),
  (10, 3, 'cart', '2026-03-10 11:15'),
  (11, 3, 'buy',  '2026-03-10 11:25'),
  (12, 4, 'view', '2026-03-10 12:00');

INSERT INTO meetings VALUES
  (1, 'Ganga',  'standup',       '2026-03-10 09:00', '2026-03-10 09:30'),
  (2, 'Ganga',  'design review', '2026-03-10 09:15', '2026-03-10 10:00'),
  (3, 'Ganga',  'interview',     '2026-03-10 10:00', '2026-03-10 11:00'),
  (4, 'Ganga',  'lunch talk',    '2026-03-10 10:30', '2026-03-10 11:30'),
  (5, 'Yamuna', 'standup',       '2026-03-10 09:00', '2026-03-10 09:30'),
  (6, 'Yamuna', 'one-on-one',    '2026-03-10 09:30', '2026-03-10 10:00'),
  (7, 'Yamuna', 'all hands',     '2026-03-10 08:30', '2026-03-10 11:00');

INSERT INTO weather VALUES
  ('2026-03-01', 30), ('2026-03-02', 32), ('2026-03-03', 31),
  ('2026-03-05', 33), ('2026-03-06', 35);

INSERT INTO monthly_sales VALUES
  ('2025-01-01',  800), ('2025-02-01', 1200), ('2025-03-01', 1500), ('2025-04-01', 1200),
  ('2025-05-01',  900), ('2025-06-01', 1100), ('2025-07-01', 1000), ('2025-08-01', 1300),
  ('2025-09-01', 1250), ('2025-10-01', 1400), ('2025-11-01', 1600), ('2025-12-01', 2000),
  ('2026-01-01', 1000), ('2026-02-01', 1500), ('2026-03-01', 1200), ('2026-04-01', 1800);

INSERT INTO seats VALUES
  (1, 'Arjun'), (2, 'Bela'), (3, 'Chirag'), (4, 'Diya'), (5, 'Esha');

INSERT INTO cab_users VALUES
  ( 1, 'Ira',   'client', false), ( 2, 'Jai',  'client', true), ( 3, 'Kiran', 'client', false),
  (10, 'Om',    'driver', false), (11, 'Pia',  'driver', false), (12, 'Raj', 'driver', true);

INSERT INTO trips VALUES
  (1, 1, 10, 'completed',           '2026-03-01'),
  (2, 2, 11, 'cancelled_by_driver', '2026-03-01'),
  (3, 3, 12, 'completed',           '2026-03-01'),
  (4, 3, 10, 'cancelled_by_client', '2026-03-01'),
  (5, 1, 11, 'completed',           '2026-03-02'),
  (6, 3, 11, 'cancelled_by_driver', '2026-03-02'),
  (7, 1, 10, 'completed',           '2026-03-02'),
  (8, 2, 10, 'completed',           '2026-03-02');`;

type Cell = string | number | null;

export const CUST_HEAD = ["id", "name"];
export const CUST_ROWS: Cell[][] = [
  [1, "Arjun"],
  [2, "Bela"],
  [3, "Chirag"],
  [4, "Diya"],
];

export const ORDER_HEAD = ["id", "customer_id", "amount", "ordered_at"];
export const ORDER_ROWS: Cell[][] = [
  [1, 1, 400, "2026-01-05"],
  [2, 2, 600, "2026-01-20"],
  [3, 1, 500, "2026-02-03"],
  [4, 3, 700, "2026-02-03"],
  [5, 2, 300, "2026-02-25"],
  [6, 3, 1200, "2026-03-10"],
  [7, 1, 800, "2026-04-02"],
  [8, 2, 1000, "2026-04-15"],
];

export const LOGIN_HEAD = ["user_id", "login_date"];
export const LOGIN_ROWS: Cell[][] = [
  [1, "2026-03-01"],
  [1, "2026-03-02"],
  [1, "2026-03-02"],
  [1, "2026-03-03"],
  [1, "2026-03-05"],
  [1, "2026-03-06"],
  [2, "2026-03-01"],
  [2, "2026-03-04"],
  [3, "2026-03-02"],
  [3, "2026-03-03"],
  [3, "2026-03-04"],
  [3, "2026-03-05"],
];

// ts shown as time of day: every event is on 2026-03-10.
export const EVENT_HEAD = ["id", "user_id", "event", "ts (10 Mar)"];
export const EVENT_ROWS: Cell[][] = [
  [1, 1, "view", "09:00"],
  [2, 1, "cart", "09:10"],
  [3, 1, "buy", "09:20"],
  [4, 1, "buy", "09:20"],
  [5, 1, "view", "10:30"],
  [6, 2, "view", "09:05"],
  [7, 2, "view", "09:50"],
  [8, 2, "cart", "10:00"],
  [9, 3, "view", "11:00"],
  [10, 3, "cart", "11:15"],
  [11, 3, "buy", "11:25"],
  [12, 4, "view", "12:00"],
];

// starts/ends shown as time of day: every meeting is on 2026-03-10.
export const MEET_HEAD = ["id", "room", "title", "starts", "ends"];
export const MEET_ROWS: Cell[][] = [
  [1, "Ganga", "standup", "09:00", "09:30"],
  [2, "Ganga", "design review", "09:15", "10:00"],
  [3, "Ganga", "interview", "10:00", "11:00"],
  [4, "Ganga", "lunch talk", "10:30", "11:30"],
  [5, "Yamuna", "standup", "09:00", "09:30"],
  [6, "Yamuna", "one-on-one", "09:30", "10:00"],
  [7, "Yamuna", "all hands", "08:30", "11:00"],
];

export const WEATHER_HEAD = ["day", "temp"];
export const WEATHER_ROWS: Cell[][] = [
  ["2026-03-01", 30],
  ["2026-03-02", 32],
  ["2026-03-03", 31],
  ["2026-03-05", 33],
  ["2026-03-06", 35],
];

export const MSALES_HEAD = ["month", "revenue"];
export const MSALES_ROWS: Cell[][] = [
  ["2025-01-01", 800], ["2025-02-01", 1200], ["2025-03-01", 1500], ["2025-04-01", 1200],
  ["2025-05-01", 900], ["2025-06-01", 1100], ["2025-07-01", 1000], ["2025-08-01", 1300],
  ["2025-09-01", 1250], ["2025-10-01", 1400], ["2025-11-01", 1600], ["2025-12-01", 2000],
  ["2026-01-01", 1000], ["2026-02-01", 1500], ["2026-03-01", 1200], ["2026-04-01", 1800],
];

export const SEAT_HEAD = ["id", "student"];
export const SEAT_ROWS: Cell[][] = [
  [1, "Arjun"],
  [2, "Bela"],
  [3, "Chirag"],
  [4, "Diya"],
  [5, "Esha"],
];

export const CAB_HEAD = ["id", "name", "role", "banned"];
export const CAB_ROWS: Cell[][] = [
  [1, "Ira", "client", "false"],
  [2, "Jai", "client", "true"],
  [3, "Kiran", "client", "false"],
  [10, "Om", "driver", "false"],
  [11, "Pia", "driver", "false"],
  [12, "Raj", "driver", "true"],
];

export const TRIP_HEAD = ["id", "client_id", "driver_id", "status", "day"];
export const TRIP_ROWS: Cell[][] = [
  [1, 1, 10, "completed", "2026-03-01"],
  [2, 2, 11, "cancelled_by_driver", "2026-03-01"],
  [3, 3, 12, "completed", "2026-03-01"],
  [4, 3, 10, "cancelled_by_client", "2026-03-01"],
  [5, 1, 11, "completed", "2026-03-02"],
  [6, 3, 11, "cancelled_by_driver", "2026-03-02"],
  [7, 1, 10, "completed", "2026-03-02"],
  [8, 2, 10, "completed", "2026-03-02"],
];
