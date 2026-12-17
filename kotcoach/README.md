# KotCoach — AI Kotlin Debugging Coach

**KotCoach** เป็นเว็บแอปพลิเคชันผู้ช่วยโค้ชการดีบัก (Digital Scaffolding AI Coach) สำหรับผู้เรียนวิชาเขียนโปรแกรม **Android Studio ด้วยภาษา Kotlin** โดยเน้นการสอนแบบชี้แนะแนวทาง ไม่เฉลยโค้ดให้คัดลอกตรงๆ เพื่อฝึกทักษะการคิดวิเคราะห์และแก้ปัญหาด้วยตนเอง

---

## ฟีเจอร์หลัก (Key Features)
- **Digital Scaffolding AI (3 ขั้นตอน)**: ถอดรหัส Error เป็นภาษาไทย, วิเคราะห์จุดเกิดปัญหา, และตั้งคำถามชวนคิด
- **Realtime Streaming Chat & แนบไฟล์/รูปภาพ**: ตอบกลับแบบเรียลไทม์ (SSE) พร้อมรองรับการแนบภาพหน้าจอ Error และไฟล์โค้ด (`.kt`, `.xml`, `.txt`)
- **Multi-Chat & Resizable Workspace**: จัดการหลายแชต (สร้างใหม่ / เปลี่ยนชื่อ / ลบ) และลากปรับขนาดกล่องโค้ดกับกล่องแชตได้อิสระ
- **การเรียนรู้ส่วนบุคคล & API Key ส่วนตัว (BYOK)**: ตั้งค่าความถนัด/แนวทางที่ต้องการให้บอทเน้น และกรอก Gemini API Key ส่วนตัวได้ในเมนูตั้งค่า Chatbot
- **บันทึกการเรียนรู้สะสมแต้ม (+10 แต้ม/ครั้ง)**: รองรับทั้งบันทึกการแก้ Error และสรุปความรู้ทั่วไป พร้อมแนบรูปภาพประกอบและหน้าประวัติย้อนหลัง (`/logs`)
- **Admin Dashboard (`/admin`)**: ดูสถิติการใช้งาน, ตารางบันทึกการเรียนรู้, ประวัติแชต AI, และส่งออกข้อมูลเป็น `.CSV` (UTF-8 BOM)

---

## Tech Stack
- **Frontend**: React 19, Vite, Tailwind CSS v4, React Router, Lucide Icons, Vercel Web Analytics
- **Backend**: Vercel Serverless Functions (Node.js)
- **Database**: Neon Postgres (`@neondatabase/serverless`)
- **AI Model**: Google Gemini REST API (`gemini-3-flash-preview` / Auto-Fallback)

---

## โครงสร้างโปรเจกต์
```text
kotcoach/
├── database/
│   └── schema_postgres.sql   # สคีมาฐานข้อมูล PostgreSQL สำหรับ Neon
└── frontend/
    ├── api/                  # Vercel Serverless Functions (/api/*)
    ├── src/                  # React Frontend (Pages, Components, Services)
    ├── vercel.json           # HTTP Security Headers
    └── package.json
```

---

## วิธีการ Run บน Local

### 1. เตรียมฐานข้อมูล (Neon Postgres)
1. สร้างโปรเจกต์ฟรีที่ [Neon Console](https://console.neon.tech/)
2. นำคำสั่ง SQL จากไฟล์ `database/schema_postgres.sql` ไปรันใน **SQL Editor** ของ Neon

### 2. ติดตั้ง Dependencies และตั้งค่า Environment
เข้าไปที่โฟลเดอร์ `frontend/`:
```powershell
cd d:\web\KotCoach\kotcoach\frontend
npm install
```

สร้างไฟล์ `frontend/.env.local` (ห้ามนำขึ้น Git) และใส่ค่าต่อไปนี้:
```env
DATABASE_URL=postgresql://...
GEMINI_API_KEY=AIza...
GEMINI_MODEL=gemini-3-flash-preview
ADMIN_PASSCODE=your_admin_passcode
SESSION_SECRET=your_random_secret_string
```

### 3. รันเซิร์ฟเวอร์ (Frontend + Backend API พร้อมกัน)
```powershell
cd d:\web\KotCoach\kotcoach\frontend
npx vercel dev
```
เปิดเบราว์เซอร์ไปที่ `http://localhost:3000` (หรือพอร์ตที่แสดงใน Terminal)

> **หมายเหตุสำหรับ Windows**: หาก `npx vercel dev` แจ้ง error `EPERM: operation not permitted, symlink` ให้เปิด **Developer Mode** ใน Windows Settings (`System → For developers`) แล้วรันใหม่อีกครั้ง
