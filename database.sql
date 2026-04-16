-- School Attendance Management System Database Schema
-- Run this file in MySQL to set up the database

CREATE DATABASE IF NOT EXISTS attendance_db;
USE attendance_db;

-- Users table (Authentication)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('teacher', 'student') NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Teachers table
CREATE TABLE IF NOT EXISTS teachers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    full_name VARCHAR(255) NOT NULL,
    employee_id VARCHAR(50) UNIQUE,
    department VARCHAR(255),
    contact_number VARCHAR(20),
    avatar VARCHAR(500) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Students table
CREATE TABLE IF NOT EXISTS students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    full_name VARCHAR(255) NOT NULL,
    student_id VARCHAR(50) UNIQUE,
    program VARCHAR(255),
    year_level VARCHAR(50),
    section VARCHAR(50),
    contact_number VARCHAR(20),
    avatar VARCHAR(500) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Classes table
CREATE TABLE IF NOT EXISTS classes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    teacher_id INT NOT NULL,
    class_name VARCHAR(255) NOT NULL,
    subject_code VARCHAR(50),
    description TEXT,
    schedule VARCHAR(255),
    room VARCHAR(100),
    checkin_deadline_time TIME DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE
);

-- Enrollments table
CREATE TABLE IF NOT EXISTS enrollments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    class_id INT NOT NULL,
    enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_enrollment (student_id, class_id),
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
);

-- Attendance Sessions table
CREATE TABLE IF NOT EXISTS attendance_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    class_id INT NOT NULL,
    teacher_id INT NOT NULL,
    session_code VARCHAR(4) NOT NULL,
    session_date DATE NOT NULL,
    checkin_deadline DATETIME NULL,
    status ENUM('active', 'ended') DEFAULT 'active',
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP NULL,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE
);

-- Attendance Records table
CREATE TABLE IF NOT EXISTS attendance_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    student_id INT NOT NULL,
    class_id INT NOT NULL,
    status ENUM('present', 'absent', 'late') DEFAULT 'absent',
    check_in_time TIMESTAMP NULL,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_attendance (session_id, student_id),
    FOREIGN KEY (session_id) REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
);

-- Sample Data (Optional)
-- Insert a sample teacher
INSERT INTO users (email, password, role) VALUES 
('teacher@school.edu', '$2b$10$example_hashed_password', 'teacher');

INSERT INTO teachers (user_id, full_name, employee_id, department) VALUES 
(1, 'Prof. Sarah Chen', 'EMP-001', 'Computer Science');

-- Note: Passwords in sample data are placeholders. 
-- Use the registration form to create real accounts with bcrypt hashed passwords.

-- ============================================================
-- MIGRATION: Run these if upgrading an existing installation
-- ============================================================
-- ALTER TABLE teachers ADD COLUMN IF NOT EXISTS avatar VARCHAR(500) DEFAULT NULL;
-- ALTER TABLE students ADD COLUMN IF NOT EXISTS avatar VARCHAR(500) DEFAULT NULL;
-- ALTER TABLE classes ADD COLUMN IF NOT EXISTS checkin_deadline_time TIME DEFAULT NULL;
-- ALTER TABLE attendance_sessions ADD COLUMN IF NOT EXISTS checkin_deadline DATETIME NULL;
