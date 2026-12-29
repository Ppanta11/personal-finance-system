# API guide for the frontend

Base URL: `http://localhost:5001/api`. Send and receive JSON.

- Every route except register and login needs the header `Authorization: Bearer <token>`.
- Amounts are **numbers in rupees** (`250.5`), not strings. Use `Number(input.value)`.
- Dates are `YYYY-MM-DD`, months are `YYYY-MM`.
- Errors look like `{ "error": "message you can show the user" }`.
- On status `401`, clear the token and go to the sign-in page (on the sign-in form itself, just show the error).

## Axios setup (put in `client/src/api.js`)

```js
import axios from "axios";

const api = axios.create({ baseURL: "http://localhost:5001/api" });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
```

Example:

```js
const { data } = await api.post("/auth/login", { email, password });
localStorage.setItem("token", data.token);
```

## Auth
| Method | Path | Send | Get back |
|---|---|---|---|
| POST | `/auth/register` | `name, email, password` (8+ characters) | `token, user` |
| POST | `/auth/login` | `email, password` | `token, user` |
| GET | `/auth/me` | | `user` |
| POST | `/auth/logout` | | signs out on all devices |

`user` = `{ id, name, email }`

## Transactions
| Method | Path | Send | Get back |
|---|---|---|---|
| GET | `/transactions` | query, all optional: `type, category, from, to, q, page, limit` | `items, total, page, pages` |
| POST | `/transactions` | `type, amount, description`; optional `category, method, date` | `transaction, alerts` |
| GET | `/transactions/:id` | | `transaction` |
| PUT | `/transactions/:id` | only the fields to change | `transaction, alerts` |
| DELETE | `/transactions/:id` | | `message` |
| GET | `/transactions/categories` | | `expense[], income[]` (for dropdowns) |
| POST | `/transactions/suggest-category` | `type, description` | `category` |

- `type`: `income` or `expense`. `method`: `cash`, `bank` or `wallet`.
- Leave out `category` to have it chosen automatically. When the user changes it, the system remembers.
- `alerts` lists budgets at 80% or more (`status`: `warning` or `exceeded`). Show them as a popup or banner.

`transaction` = `{ id, type, amount, description, category, method, date }`

## Budgets
| Method | Path | Send | Get back |
|---|---|---|---|
| GET | `/budgets?month=2027-01` | month is optional | `month, budgets[]` |
| PUT | `/budgets` | `category, amount`; optional `month` | `budget` (creates or replaces) |
| DELETE | `/budgets/:id` | | `message` |

`category` is an expense category, or `Overall` for the whole month.

`budget` = `{ id, month, category, budget, spent, remaining, percentUsed, status }`

## Groups
| Method | Path | Send |
|---|---|---|
| GET | `/groups` | returns `groups[]`: `id, name, memberCount, myBalance` |
| POST | `/groups` | `name` |
| GET | `/groups/:id` | |
| POST | `/groups/:id/members` | `email` (that person must have signed up; creator only) |
| POST | `/groups/:id/expenses` | see below |
| DELETE | `/groups/:id/expenses/:expenseId` | |
| POST | `/groups/:id/settlements` | `from, to, amount` (member ids; payer or receiver only) |

Everything except the list returns `group`:
`{ id, name, createdBy, members, expenses, settlements, balances, suggestedPayments }`

- `balances`: `{ user, balance }`. Positive means they are owed money, negative means they owe.
- `suggestedPayments`: `{ from, to, amount }`. Put a "Mark as paid" button on each, which calls settlements with `from.id`, `to.id` and `amount`.

Equal split (`paidBy` defaults to you, `splitBetween` to everyone):
```json
{ "description": "Dinner", "amount": 900, "paidBy": "<id>", "splitBetween": ["<id>", "<id>"] }
```
Custom split (shares must add up to the amount):
```json
{ "description": "Gas", "amount": 60, "splitType": "custom",
  "shares": [{ "user": "<id>", "amount": 20 }, { "user": "<id>", "amount": 40 }] }
```

Group expenses are kept separate from personal transactions and budgets.

## Reports (for charts)
| Method | Path | Get back |
|---|---|---|
| GET | `/reports/monthly?month=2027-01` | `income, expense, savings, expenseByCategory[], incomeByCategory[]` |
| GET | `/reports/trend?months=6` | `months[]`: `month, income, expense` |

## Suggested screens
1. Sign up and sign in
2. Dashboard: monthly totals, category pie chart, trend line chart, budget alerts
3. Transactions: list, search, add and edit form
4. Budgets: progress bars coloured by `status`
5. Groups: list, then one group with expenses, balances and payments
