# Hazzino ERP

Internal IT Company Employee & Task Management ERP (`server/` Express + Prisma + Socket.IO API and `client/` Next.js App Router frontend).

## Quick Start (Local)

### 1. Backend (`server/`)
```powershell
cd server
npm install
npx prisma generate
npx prisma db push
npm run prisma:seed
npm run dev
```
Runs API + Socket.IO on `http://localhost:4000`.

### 2. Frontend (`client/`)
```powershell
cd client
npm install
npm run dev
```
Runs Next.js UI on `http://localhost:3000`.

## Seeded Demo Accounts
- **Admin / Director:** `admin@gmail.com` / `Admin@123`
- **HR Manager:** `hr@gmail.com` / `Hr@123`
- **Employee:** `rubalatha@gmail.com` / `Emp@123`
