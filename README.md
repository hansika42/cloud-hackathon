# cloud-hackathon
a nimbuslab cloud project designed under 48 hours. 
# NimbusLab — Cloud Virtualisation & Resource Management Dashboard

NimbusLab is a full-stack cloud virtualisation and resource management platform built for a hackathon. It simulates a multi-tenant physical host pool with VM lifecycle management, placement policies (**Best-Fit** & **First-Fit**), live migration, host consolidation, and event-log-driven metering & billing.

## Live Demo
- **Frontend (Vercel):** 'https://cloud-hackathon-ecru.vercel.app'
- **Backend API (Render):** 'https://nimbuslab-api-vbhj.onrender.com'
- **Health Check:** 'https://nimbuslab-api-vbhj.onrender.com/health'

### Demo Admin Credentials
- **Email:** `admin@nimbuslab.local`
- **Password:** `admin123`

> *Note: Since the backend is hosted on Render's free tier, the first request may take ~30–50 seconds to wake up.*

---

## Features
- **Interactive Login UI:** Animated blue sky with floating white clouds and a glassmorphic pink login card.
- **Role-Based Access Control (JWT):** Secure authentication for Admins and Tenants.
- **KPI Summary Dashboard:** Real-time overview of Active Hosts, Running VMs, Total vCPU Used, and Current Bill (₹).
- **Physical Host Pool Monitoring:** Live vCPU (with overcommit support) and RAM usage progress bars with active pulse indicators.
- **VM Lifecycle Management:** Create, Start, Stop, Terminate, and Migrate VMs with quick spec presets (**Small**, **Medium**, **Large**) and OS Image selection.
- **Placement Policies & Consolidation:** Switch between **Best-Fit** and **First-Fit** placement policies, and consolidate hosts to estimate energy savings.
- **Event-Log-Driven Billing:** Automatic metering and cost calculation based on running hours, vCPU, and RAM usage.
- **Audit Event Log:** Color-coded badges for `CREATE`, `START`, `STOP`, `MIGRATE`, and `TERMINATE` events.

---

## Tech Stack
- **Frontend:** React (Vite), Axios, Custom CSS (Glassmorphism & Animations)
- **Backend:** Node.js, Express.js, JWT Authentication
- **Database:** MongoDB Atlas (Mongoose)
- **Deployment:** Vercel (Frontend), Render (Backend)

---

