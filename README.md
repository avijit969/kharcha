# 💸 Kharcha - Expense Tracking Made Simple

**Kharcha** is a smart and simple expense tracking app that helps you manage group expenses effortlessly. Whether you're planning a trip, managing roommates, or organizing an event — **Kharcha** keeps your finances transparent and under control.

> 🧾 _“Kharcha” means **expense** and “Khata” means **group of expenses** in Odia._

---

## ✨ Features

### 🗂️ Khata Management

- ➕ Create a new **Khata** (group of expenses)
- 👥 Add and manage **members** in a Khata
- 📋 View all your **Khatas**
- 👀 View all **members** of a Khata

### 💰 Kharcha Management

- ➕ Add a new **Kharcha** (expense)
- ✏️ Update an existing Kharcha
- ❌ Delete a Kharcha
- 📃 View all **Kharchas**
- 🧾 View all **expenses** in a Khata
- 👤 View all **expenses** made by a member

### 🔔 Notifications

- 🚨 Send **notifications** to all members of a Khata when a new expense is added
- 📥 Notify a **specific member** when an expense is added for them
- ✉️ Send **invitation notifications** to join a Khata

### 📊 Insights & Settlements

- 📈 Spending trends, category breakdowns and top spenders, for 7, 30 or 90 days
- 🤝 Who owes whom in each Khata, with suggested settle-ups
- 💵 Record repayments by cash, UPI or bank transfer

---

## 🧠 Why Kharcha?

✅ Easy-to-use interface  
✅ Perfect for group trips, events, roommates, or family budgets  
✅ Keep everyone in the loop with smart notifications  
✅ Stay transparent and organized

---

## 🛠️ Tech Stack

- **App:** Expo SDK 58, Expo Router (`src/app`), React 19 with the React Compiler
- **Backend:** [Convex](https://convex.dev) (`convex/`), with Convex Auth (email + password)
- **UI:** Uniwind (Tailwind v4), `@gorhom/bottom-sheet`, Reanimated, native tabs on iOS
- **Data:** TanStack Query cache over Convex queries

---

## 🚀 Get Started

```bash
bun install
bunx convex dev      # creates or links a Convex deployment and writes .env.local
bun run start        # in another terminal
```

Checks: `bun run typecheck`, `bun run lint`, `bun test tests`.

---

## 🙌 Built with Love

Crafted with ❤️ to bring clarity and ease to shared spending.
