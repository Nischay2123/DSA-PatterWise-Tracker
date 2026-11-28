// The one dataset the whole SQL course runs on: a 7-person startup.
// Every lesson's queries, result tables and diagrams use these rows, so a
// learner can paste COMPANY_SQL into psql once and re-run every example.
// Deliberate quirks, each one a lesson: Ravi and Meera tie on salary (ranking),
// Nina has no department and no salary yet (NULL traps), Legal has nobody
// (LEFT JOIN / anti-join), Asha has no manager (self-join, hierarchy).

export const COMPANY_SQL = `DROP TABLE IF EXISTS employees, departments;

CREATE TABLE departments (
  id   int  PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE employees (
  id         int  PRIMARY KEY,
  name       text NOT NULL,
  dept_id    int  REFERENCES departments(id),
  manager_id int  REFERENCES employees(id),
  salary     int,
  hired_on   date NOT NULL
);

INSERT INTO departments VALUES
  (1, 'Engineering'), (2, 'Sales'), (3, 'HR'), (4, 'Legal');

INSERT INTO employees VALUES
  (1, 'Asha',  1, NULL, 150000, '2019-03-01'),
  (2, 'Ravi',  1, 1,    120000, '2020-07-15'),
  (3, 'Meera', 1, 1,    120000, '2021-01-10'),
  (4, 'Kabir', 2, 1,     90000, '2020-11-01'),
  (5, 'Zoya',  2, 4,     70000, '2022-02-20'),
  (6, 'Dev',   3, 1,     65000, '2023-05-05'),
  (7, 'Nina',  NULL, 1,  NULL,  '2024-01-08');`;

export const EMP_HEAD = ["id", "name", "dept_id", "manager_id", "salary", "hired_on"];
export const EMP_ROWS: (string | number | null)[][] = [
  [1, "Asha", 1, null, 150000, "2019-03-01"],
  [2, "Ravi", 1, 1, 120000, "2020-07-15"],
  [3, "Meera", 1, 1, 120000, "2021-01-10"],
  [4, "Kabir", 2, 1, 90000, "2020-11-01"],
  [5, "Zoya", 2, 4, 70000, "2022-02-20"],
  [6, "Dev", 3, 1, 65000, "2023-05-05"],
  [7, "Nina", null, 1, null, "2024-01-08"],
];

export const DEPT_HEAD = ["id", "name"];
export const DEPT_ROWS: (string | number)[][] = [
  [1, "Engineering"],
  [2, "Sales"],
  [3, "HR"],
  [4, "Legal"],
];
