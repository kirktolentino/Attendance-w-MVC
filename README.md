# 🎓 EduAttend — School Attendance Management System

A modern, full-stack school attendance management system built with Node.js, Express, EJS, and MySQL. Features a clean **green & dark green** theme with role-based dashboards for Teachers and Students.

---

## 📸 Features

### Teacher
- Secure login & registration
- Dashboard with stats (today's classes, active sessions, total students)
- Create & manage classes
- Enroll / remove students per class
- Start attendance sessions → auto-generates 4-digit codes
- Real-time attendance management (mark Present / Absent / Late)
- End sessions, view history, filter by date & class
- Detailed reports with attendance percentages
- Profile management & password change

### Student
- Secure login & registration
- Dashboard with today's classes, attendance stats, quick check-in
- Check-in using 4-digit session code (animated digit input)
- View complete attendance history with filters
- Profile management (student ID, program, year level, section)
- Password change

---

## 🛠 Technology Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js + Express.js |
| Frontend | EJS templates + Custom CSS |
| Database | MySQL |
| Auth | bcrypt + express-session |
| Icons | Font Awesome 6 |

---

## 📁 Folder Structure

```
attendance-system/
├── app.js                      # Main entry point
├── .env                        # Environment variables
├── database.sql                # MySQL schema
├── package.json
│
├── config/
│   └── database.js             # MySQL connection pool
│
├── controllers/
│   ├── authController.js       # Login, register, logout
│   ├── teacherController.js    # All teacher logic
│   └── studentController.js   # All student logic
│
├── middleware/
│   └── auth.js                 # Session guards
│
├── routes/
│   ├── auth.js
│   ├── teacher.js
│   └── student.js
│
├── views/
│   ├── auth/
│   │   ├── login.ejs
│   │   └── register.ejs
│   ├── teacher/
│   │   ├── dashboard.ejs
│   │   ├── classes.ejs
│   │   ├── class-students.ejs
│   │   ├── attendance.ejs
│   │   ├── session.ejs
│   │   ├── reports.ejs
│   │   └── profile.ejs
│   ├── student/
│   │   ├── dashboard.ejs
│   │   ├── checkin.ejs
│   │   ├── records.ejs
│   │   └── profile.ejs
│   ├── partials/
│   │   ├── header.ejs
│   │   ├── footer.ejs
│   │   ├── flash.ejs
│   │   ├── teacher-sidebar.ejs
│   │   └── student-sidebar.ejs
│   └── 404.ejs
│
└── public/
    ├── css/
    │   └── style.css
    └── js/
        └── main.js
```

---

## ⚡ Setup Instructions

### Prerequisites
- Node.js v16+ installed
- MySQL 8.0+ installed and running

---

### Step 1 — Clone / Download the Project

Place the `attendance-system` folder wherever you like on your computer.

---

### Step 2 — Install Dependencies

Open terminal in the project folder and run:

```bash
npm install
```

This installs: `express`, `mysql2`, `ejs`, `nodemon`, `dotenv`, `express-session`, `bcrypt`, `body-parser`

---

### Step 3 — Create the Database

Open your MySQL client (MySQL Workbench, phpMyAdmin, or terminal) and run:

```sql
-- Option A: Via terminal
mysql -u root -p < database.sql

-- Option B: Copy-paste database.sql contents into MySQL Workbench/phpMyAdmin
```

This creates the `attendance_db` database with all required tables.

---

### Step 4 — Configure Environment Variables

Edit the `.env` file:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password_here
DB_NAME=attendance_db
SESSION_SECRET=any_long_random_string_here
PORT=3000
```

> ⚠️ Replace `your_mysql_password_here` with your actual MySQL root password.

---

### Step 5 — Run the System

```bash
# Development (auto-restart on file changes)
npm run dev

# Or production
npm start
```

Open your browser: **http://localhost:3000**

---

## 🔑 Getting Started (First Use)

### Create Teacher Account
1. Go to http://localhost:3000/auth/register
2. Enter email & password
3. Select role: **Teacher**
4. Click Register
5. Login and go to **My Profile** → update your full name

### Create Student Account
1. Register with role: **Student**
2. Login and go to **My Profile** → complete student details

### Teacher Workflow
1. Go to **My Classes** → Create a class
2. Go to class → **Manage Students** → Add students
3. Go to **Attendance** → **Start Session** (select class)
4. Share the 4-digit code with students
5. Students check in; teacher can also manually mark status

### Student Workflow
1. Login → **Check-In** tab
2. Enter the 4-digit code from teacher
3. Click **Check In Now**
4. View records in **My Records**

---

## 🗄 Database Tables

| Table | Description |
|-------|-------------|
| `users` | Authentication (email, password, role) |
| `teachers` | Teacher profiles |
| `students` | Student profiles |
| `classes` | Classes created by teachers |
| `enrollments` | Student-class enrollment links |
| `attendance_sessions` | Sessions with 4-digit codes |
| `attendance_records` | Individual attendance status per session |

---

## 🎨 Design Theme

- **Primary Color:** `#22c55e` (Green)
- **Secondary:** `#16a34a` (Dark Green)
- **Sidebar:** `#0f2417` (Very Dark Green)
- **Background:** `#f0fdf4` (Light Green tint)
- **Cards:** White with subtle shadows
- **Status Colors:** Green (present), Red (absent), Orange (late)

---

## 🔒 Security Features

- Passwords hashed with **bcrypt** (salt rounds: 10)
- Session-based authentication with **express-session**
- Role-based route guards (teacher/student middleware)
- Session expires after 24 hours
- CSRF-safe via form POSTs with session validation

---

## 📱 Responsive Design

- Desktop: Full sidebar + content layout
- Tablet: Collapsible sidebar
- Mobile: Hamburger menu, stacked cards

---

## 🐛 Troubleshooting

**Cannot connect to database:**
- Check MySQL is running: `mysql -u root -p`
- Verify `.env` DB credentials
- Ensure `attendance_db` database exists

**Port already in use:**
- Change `PORT=3000` to `PORT=3001` in `.env`

**Session issues:**
- Clear browser cookies and try again
- Ensure `SESSION_SECRET` is set in `.env`
